<?php

namespace App\EventSubscriber;

use App\Security\JsonAuthHandler;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\RateLimiter\RateLimiterFactory;

/**
 * CSRF defence in depth (on top of SameSite=Strict session cookies): every state-changing API request
 * must carry the custom `X-DevDhia: 1` header (impossible cross-site without a CORS preflight we never
 * grant) and, when the browser sends an Origin, it must be an allowed one. Also rate-limits writes per IP.
 */
final class ApiGuardSubscriber implements EventSubscriberInterface
{
    /** @var string[] */
    private array $origins;

    public function __construct(string $allowedOrigins, private RateLimiterFactory $apiWritesLimiter)
    {
        $this->origins = array_values(array_filter(array_map('trim', explode(',', $allowedOrigins))));
    }

    public static function getSubscribedEvents(): array
    {
        // before the firewall (priority 8) so forged requests never reach authentication
        return [KernelEvents::REQUEST => ['onRequest', 64]];
    }

    public function onRequest(RequestEvent $event): void
    {
        $req = $event->getRequest();
        if (!$event->isMainRequest() || !str_starts_with($req->getPathInfo(), '/api/') || $req->isMethodSafe()) {
            return;
        }
        if ($req->headers->get('X-DevDhia') !== '1') {
            $event->setResponse(JsonAuthHandler::error(403, 'csrf', 'En-tête de sécurité manquant'));
            return;
        }
        $origin = $req->headers->get('Origin');
        if ($origin !== null && !in_array($origin, $this->origins, true) && parse_url($origin, PHP_URL_HOST) . (parse_url($origin, PHP_URL_PORT) ? ':' . parse_url($origin, PHP_URL_PORT) : '') !== $req->getHttpHost()) {
            $event->setResponse(JsonAuthHandler::error(403, 'csrf', 'Origine non autorisée'));
            return;
        }
        if (!$this->apiWritesLimiter->create($req->getClientIp() ?? 'unknown')->consume()->isAccepted()) {
            $event->setResponse(JsonAuthHandler::error(429, 'rate_limited', 'Trop de requêtes, réessayez dans un instant.'));
        }
    }
}
