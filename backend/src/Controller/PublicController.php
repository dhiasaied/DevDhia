<?php

namespace App\Controller;

use App\Dto\AssistantInput;
use App\Dto\ClientErrorInput;
use App\Dto\LeadInput;
use App\Dto\PageHitInput;
use App\Entity\CaseStudy;
use App\Entity\Department;
use App\Entity\Employee;
use App\Entity\Lead;
use App\Entity\Room;
use App\Entity\Testimonial;
use App\Message\TriageLead;
use App\Security\JsonAuthHandler;
use App\Service\Ai\Assistant;
use App\Service\Analytics;
use App\Service\Audit;
use App\Service\Emails;
use App\Service\Settings;
use App\Service\SiteData;
use App\Service\Turnstile;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Unauthenticated endpoints, all under /api/public (rate-limited per IP by PublicRateLimitSubscriber):
 * the 3D HQ data, site info (contact details, CAPTCHA key), project requests, the AI assistant,
 * privacy-friendly analytics, portfolio, testimonials and front-end error reports.
 */
#[Route('/api/public')]
final class PublicController extends AbstractController
{
    public function __construct(private EntityManagerInterface $em) {}

    #[Route('/hq', methods: ['GET'])]
    public function hq(SiteData $site): JsonResponse
    {
        $res = $this->json([
            'departments' => array_map(fn (Department $d) => $d->toArray(), $this->em->getRepository(Department::class)->findBy([], ['sort' => 'ASC'])),
            'rooms' => array_map(fn (Room $r) => $r->toArray(), $this->em->getRepository(Room::class)->findBy([], ['level' => 'DESC', 'row' => 'ASC', 'col' => 'ASC'])),
            'employees' => array_map(fn (Employee $e) => $e->toArray(), $this->em->getRepository(Employee::class)->findBy([], ['id' => 'ASC'])),
            'alerts' => $site->alerts(),
        ]);
        $res->headers->set('Cache-Control', 'public, max-age=15');
        return $res;
    }

    /** Site-wide public info: contact details (scraper-resistant), CAPTCHA site key, privacy version, feature flags. */
    #[Route('/site', methods: ['GET'])]
    public function site(Settings $settings, Turnstile $turnstile, #[Autowire('%env(PRIVACY_VERSION)%')] string $privacyVersion): JsonResponse
    {
        $limits = $settings->aiLimits();
        $res = $this->json([
            'contact' => $settings->publicContact(),
            'turnstileSiteKey' => $turnstile->siteKey(),
            'privacyVersion' => $privacyVersion,
            'retentionMonths' => $settings->leadRetentionMonths(),
            'assistant' => $limits['assistantEnabled'] && $settings->anthropicKey()['key'] !== null,
        ]);
        $res->headers->set('Cache-Control', 'public, max-age=60');
        return $res;
    }

    /**
     * Public project request: CAPTCHA + honeypot + consent + rate limit. Saved immediately; the AI triage and the
     * two e-mails (owner notification, client confirmation) run in the background through Messenger.
     */
    #[Route('/leads', methods: ['POST'])]
    public function createLead(
        Request $request,
        #[MapRequestPayload] LeadInput $in,
        RateLimiterFactory $publicLeadsLimiter,
        Turnstile $turnstile,
        MessageBusInterface $bus,
        Emails $emails,
        Settings $settings,
        Audit $audit,
        LoggerInterface $logger,
        #[Autowire('%env(PRIVACY_VERSION)%')] string $privacyVersion,
    ): JsonResponse {
        if (!$publicLeadsLimiter->create($request->getClientIp() ?? 'unknown')->consume()->isAccepted()) {
            return JsonAuthHandler::error(429, 'rate_limited', 'Too many requests sent. Please try again later.');
        }
        if (!$turnstile->verify($in->captcha, $request->getClientIp())) {
            return JsonAuthHandler::error(400, 'captcha_failed', 'Please complete the security check and try again.', [['path' => 'captcha', 'message' => 'Security check failed.']]);
        }
        $lead = new Lead(trim($in->name), mb_strtolower(trim($in->email)), trim($in->company), $in->projectType, $in->budget, trim($in->deadline), trim($in->description));
        $lead->privacyVersion = $privacyVersion;
        $lead->triageStatus = $settings->anthropicKey()['key'] !== null ? 'pending' : 'skipped';
        $this->em->persist($lead);
        $this->em->flush();
        $audit->log('lead.create', $lead->reference(), ['type' => $lead->projectType, 'budget' => $lead->budget], $lead->email);

        // background work: a failure here never loses the request
        try {
            $emails->leadNotification($lead);
            $emails->leadConfirmation($lead);
        } catch (\Throwable $e) {
            $logger->error('Lead e-mails could not be queued', ['lead' => $lead->getId(), 'error' => $e->getMessage()]);
        }
        if ($lead->triageStatus === 'pending') {
            try {
                $bus->dispatch(new TriageLead($lead->getId()));
            } catch (\Throwable $e) {
                $logger->warning('Lead triage could not be queued', ['lead' => $lead->getId(), 'error' => $e->getMessage()]);
            }
        }
        return $this->json(['ok' => true, 'reference' => $lead->reference()], 201);
    }

    /** The English website assistant (guardrailed; see Assistant). One CAPTCHA per conversation. */
    #[Route('/assistant', methods: ['POST'])]
    public function assistant(Request $request, #[MapRequestPayload] AssistantInput $in, Assistant $assistant, RateLimiterFactory $assistantLimiter, Turnstile $turnstile): JsonResponse
    {
        if (!$assistantLimiter->create($request->getClientIp() ?? 'unknown')->consume()->isAccepted()) {
            return JsonAuthHandler::error(429, 'rate_limited', 'You have sent many messages. Please continue with the project form or the contact page.');
        }
        $messages = array_map(fn ($m) => ['role' => $m->role, 'content' => trim($m->content)], $in->messages);
        if (end($messages)['role'] !== 'user' || $messages[0]['role'] !== 'user') {
            return JsonAuthHandler::error(400, 'validation_error', 'Invalid conversation.');
        }
        $session = $request->getSession();
        $verifiedUntil = (int) $session->get('assistant_verified_until', 0);
        if ($verifiedUntil < time()) {
            if (!$turnstile->verify($in->captcha, $request->getClientIp())) {
                return JsonAuthHandler::error(400, 'captcha_failed', 'Please complete the security check to chat with the assistant.');
            }
            $session->set('assistant_verified_until', time() + 1800);
        }
        return $this->json($assistant->reply($messages));
    }

    /** Cookie-less analytics hit. Ignored for Do-Not-Track / Global Privacy Control browsers. */
    #[Route('/analytics', methods: ['POST'])]
    public function analytics(Request $request, #[MapRequestPayload] PageHitInput $in, Analytics $analytics, RateLimiterFactory $analyticsLimiter): Response
    {
        $optOut = $request->headers->get('DNT') === '1' || $request->headers->get('Sec-GPC') === '1';
        $path = Analytics::normalizePath($in->path);
        if (!$optOut && $path !== null && $analyticsLimiter->create($request->getClientIp() ?? 'unknown')->consume()->isAccepted()) {
            $analytics->hit($path, (string) $request->getClientIp(), (string) $request->headers->get('User-Agent'));
        }
        return new Response(null, 204);
    }

    #[Route('/work', methods: ['GET'])]
    public function work(): JsonResponse
    {
        $res = $this->json(array_map(fn (CaseStudy $c) => $c->toArray(), $this->em->getRepository(CaseStudy::class)->findBy(['published' => true], ['sort' => 'ASC', 'id' => 'DESC'])));
        $res->headers->set('Cache-Control', 'public, max-age=60');
        return $res;
    }

    #[Route('/work/{slug}', methods: ['GET'], requirements: ['slug' => '[a-z0-9-]{1,80}'])]
    public function workItem(string $slug): JsonResponse
    {
        $c = $this->em->getRepository(CaseStudy::class)->findOneBy(['slug' => $slug, 'published' => true]) ?? throw $this->createNotFoundException('Case study not found');
        return $this->json($c->toArray());
    }

    #[Route('/testimonials', methods: ['GET'])]
    public function testimonials(): JsonResponse
    {
        // only quotes the client explicitly agreed to publish
        $rows = $this->em->getRepository(Testimonial::class)->findBy(['published' => true, 'consent' => true], ['sort' => 'ASC', 'id' => 'DESC']);
        $res = $this->json(array_map(fn (Testimonial $t) => $t->toArray(), $rows));
        $res->headers->set('Cache-Control', 'public, max-age=60');
        return $res;
    }

    /** Front-end error monitoring: JavaScript errors from the Angular app are logged server-side. */
    #[Route('/client-errors', methods: ['POST'])]
    public function clientError(Request $request, #[MapRequestPayload] ClientErrorInput $in, RateLimiterFactory $clientErrorsLimiter, LoggerInterface $logger): Response
    {
        if ($clientErrorsLimiter->create($request->getClientIp() ?? 'unknown')->consume()->isAccepted()) {
            $logger->error('Front-end error: ' . $in->message, ['path' => $in->path, 'stack' => mb_substr($in->stack, 0, 2000)]);
        }
        return new Response(null, 204);
    }
}
