<?php

namespace App\Controller;

use App\Dto\LeadInput;
use App\Entity\Department;
use App\Entity\Employee;
use App\Entity\Lead;
use App\Entity\Room;
use App\Security\JsonAuthHandler;
use App\Service\Ai\AiException;
use App\Service\Ai\StudioAi;
use App\Service\Audit;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\Routing\Attribute\Route;

/** Unauthenticated endpoints: the 3D HQ data, health, and the « Démarrer un projet » form. */
final class PublicController extends AbstractController
{
    public const ALERTS = [
        ['title' => 'Hiba', 'body' => "a trouvé 1 bug que personne n'avait vu."],
        ['title' => 'Cafétéria', 'body' => 'La machine à café est en panne depuis lundi.'],
        ['title' => 'Théo', 'body' => 'Build de playtest #212 réussi.'],
        ['title' => 'Eya', 'body' => '3 412 tentatives bloquées par le pare-feu.'],
    ];

    public function __construct(private EntityManagerInterface $em) {}

    #[Route('/api/hq', methods: ['GET'])]
    public function hq(): JsonResponse
    {
        $res = $this->json([
            'departments' => array_map(fn (Department $d) => $d->toArray(), $this->em->getRepository(Department::class)->findBy([], ['sort' => 'ASC'])),
            'rooms' => array_map(fn (Room $r) => $r->toArray(), $this->em->getRepository(Room::class)->findBy([], ['level' => 'DESC', 'row' => 'ASC', 'col' => 'ASC'])),
            'employees' => array_map(fn (Employee $e) => $e->toArray(), $this->em->getRepository(Employee::class)->findBy([], ['id' => 'ASC'])),
            'alerts' => self::ALERTS,
        ]);
        $res->headers->set('Cache-Control', 'public, max-age=15');
        return $res;
    }

    #[Route('/api/health', methods: ['GET'])]
    public function health(): JsonResponse
    {
        try {
            $this->em->getConnection()->executeQuery('SELECT 1');
            return $this->json(['status' => 'ok', 'db' => 'ok', 'time' => date(DATE_ATOM)]);
        } catch (\Throwable) {
            return $this->json(['status' => 'degraded', 'db' => 'down'], 503);
        }
    }

    /**
     * Public project request. Rate-limited per IP, honeypot-protected, validated; the AI triage
     * (departments, team, duration, risks…) is only stored for the staff, never returned to the visitor.
     */
    #[Route('/api/leads', methods: ['POST'])]
    public function createLead(
        Request $request,
        #[MapRequestPayload] LeadInput $in,
        RateLimiterFactory $publicLeadsLimiter,
        StudioAi $ai,
        Audit $audit,
        LoggerInterface $logger,
    ): JsonResponse {
        if (!$publicLeadsLimiter->create($request->getClientIp() ?? 'unknown')->consume()->isAccepted()) {
            return JsonAuthHandler::error(429, 'rate_limited', 'Trop de demandes envoyées. Réessayez plus tard.');
        }
        $lead = new Lead(trim($in->name), mb_strtolower(trim($in->email)), trim($in->company), $in->projectType, $in->budget, trim($in->deadline), trim($in->description));
        $this->em->persist($lead);
        $this->em->flush();
        $audit->log('lead.create', (string) $lead->getId(), ['type' => $lead->projectType, 'budget' => $lead->budget], $lead->email);

        if ($ai->isConfigured()) {
            try {
                $lead->triage = $ai->triageLead($lead)['data'];
                $this->em->flush();
            } catch (AiException $e) {
                // the request is saved anyway; staff can re-run the triage from the back-office
                $logger->warning('Lead triage failed', ['lead' => $lead->getId(), 'code' => $e->errorCode]);
            }
        }
        return $this->json(['ok' => true, 'reference' => sprintf('DD-%05d', $lead->getId())], 201);
    }
}
