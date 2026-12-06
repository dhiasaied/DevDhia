<?php

namespace App\EventSubscriber;

use App\Entity\User;
use App\Security\JsonAuthHandler;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * Administrators must have two-factor authentication enabled: until they do, every back-office API call
 * except the account/2FA setup endpoints answers 403 `twofa_required`.
 */
final class RequireAdminTwoFactorSubscriber implements EventSubscriberInterface
{
    public function __construct(private Security $security) {}

    public static function getSubscribedEvents(): array
    {
        // after the firewall (priority 8) has authenticated the session
        return [KernelEvents::REQUEST => ['onRequest', 7]];
    }

    public function onRequest(RequestEvent $event): void
    {
        $path = $event->getRequest()->getPathInfo();
        if (!$event->isMainRequest() || !str_starts_with($path, '/api/') || str_starts_with($path, '/api/auth/') || str_starts_with($path, '/api/public/') || str_starts_with($path, '/api/health')) {
            return;
        }
        $user = $this->security->getUser();
        if ($user instanceof User && $user->getRole() === 'admin' && !$user->totpEnabled) {
            $event->setResponse(JsonAuthHandler::error(403, 'twofa_required', 'Administrators must enable two-factor authentication first (Account › Security).'));
        }
    }
}
