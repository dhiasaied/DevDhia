<?php

namespace App\EventSubscriber;

use App\Security\JsonAuthHandler;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\RateLimiter\RateLimiterFactory;

/**
 * Per-IP rate limit on every unauthenticated endpoint (public API, health, auth, sitemap, robots).
 * Sensitive endpoints add their own stricter limiters (project form, assistant, password reset, login).
 */
final class PublicRateLimitSubscriber implements EventSubscriberInterface
{
    private const PUBLIC = '#^/(api/public/|api/health|api/auth/(login|session|forgot-password|reset-password)|sitemap\.xml$|robots\.txt$)#';

    public function __construct(private RateLimiterFactory $publicApiLimiter) {}

    public static function getSubscribedEvents(): array
    {
        return [KernelEvents::REQUEST => ['onRequest', 70]];
    }

    public function onRequest(RequestEvent $event): void
    {
        $req = $event->getRequest();
        if (!$event->isMainRequest() || !preg_match(self::PUBLIC, $req->getPathInfo())) {
            return;
        }
        $limit = $this->publicApiLimiter->create($req->getClientIp() ?? 'unknown')->consume();
        if (!$limit->isAccepted()) {
            $res = JsonAuthHandler::error(429, 'rate_limited', 'Too many requests, please slow down.');
            $res->headers->set('Retry-After', (string) max(1, $limit->getRetryAfter()->getTimestamp() - time()));
            $event->setResponse($res);
        }
    }
}
