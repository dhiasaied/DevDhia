<?php

namespace App\Controller;

use App\Dto\LeadUpdateInput;
use App\Entity\Lead;
use App\Service\Ai\StudioAi;
use App\Service\Audit;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/** Staff side of the project requests (« Marketing & ventes »). */
#[Route('/api/leads')]
final class LeadController extends AbstractController
{
    public function __construct(private EntityManagerInterface $em, private Audit $audit) {}

    #[Route('', methods: ['GET'])]
    public function list(Request $request): JsonResponse
    {
        $status = (string) $request->query->get('status', '');
        $criteria = in_array($status, Lead::STATUSES, true) ? ['status' => $status] : [];
        return $this->json(array_map(fn (Lead $l) => $l->toArray(), $this->em->getRepository(Lead::class)->findBy($criteria, ['createdAt' => 'DESC'], 200)));
    }

    #[Route('/{id}', methods: ['GET'], requirements: ['id' => '\d{1,9}'])]
    public function get(int $id): JsonResponse
    {
        return $this->json($this->find($id)->toArray());
    }

    #[Route('/{id}', methods: ['PATCH'], requirements: ['id' => '\d{1,9}'])]
    #[IsGranted('ROLE_EDITOR')]
    public function update(int $id, #[MapRequestPayload] LeadUpdateInput $in): JsonResponse
    {
        $lead = $this->find($id);
        $lead->status = $in->status;
        $lead->notes = $in->notes;
        $this->em->flush();
        $this->audit->log('lead.update', (string) $id, ['status' => $in->status]);
        return $this->json($lead->toArray());
    }

    #[Route('/{id}/triage', methods: ['POST'], requirements: ['id' => '\d{1,9}'])]
    #[IsGranted('ROLE_EDITOR')]
    public function triage(int $id, StudioAi $ai): JsonResponse
    {
        $lead = $this->find($id);
        $res = $ai->triageLead($lead);
        $lead->triage = $res['data'];
        $this->em->flush();
        $this->audit->log('ai.lead_triage', (string) $id, ['model' => $res['model'], 'tokens' => ['input' => $res['input'], 'output' => $res['output']]]);
        return $this->json($lead->toArray());
    }

    private function find(int $id): Lead
    {
        return $this->em->find(Lead::class, $id) ?? throw $this->createNotFoundException('Demande introuvable');
    }
}
