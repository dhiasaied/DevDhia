<?php

namespace App\EventSubscriber;

use App\Entity\User;
use App\Service\Audit;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Security\Http\Event\LogoutEvent;

final class LogoutSubscriber implements EventSubscriberInterface
{
    public function __construct(private Audit $audit) {}

    public static function getSubscribedEvents(): array
    {
        return [LogoutEvent::class => 'onLogout'];
    }

    public function onLogout(LogoutEvent $event): void
    {
        $user = $event->getToken()?->getUser();
        if ($user instanceof User) {
            $this->audit->log('auth.logout', $user->getEmail(), [], $user->getEmail());
        }
        $event->setResponse(new JsonResponse(['ok' => true]));
    }
}
