<?php

namespace App\EventSubscriber;

use App\Entity\User;
use App\Security\TwoFactor;
use App\Security\TwoFactorException;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\Security\Http\Event\CheckPassportEvent;

/**
 * Second step of the JSON login: runs after the password check. Accounts with 2FA enabled must send
 * `otp` (6-digit code or a backup code) in the same request; otherwise the login fails with otp_required.
 */
final class TwoFactorLoginSubscriber implements EventSubscriberInterface
{
    public function __construct(private TwoFactor $twoFactor, private RequestStack $requests) {}

    public static function getSubscribedEvents(): array
    {
        // CheckCredentialsListener (password) runs at priority 0
        return [CheckPassportEvent::class => ['onCheckPassport', -100]];
    }

    public function onCheckPassport(CheckPassportEvent $event): void
    {
        $user = $event->getPassport()->getUser();
        if (!$user instanceof User || !$user->totpEnabled) {
            return;
        }
        $body = json_decode((string) $this->requests->getMainRequest()?->getContent(), true);
        $otp = is_array($body) ? trim((string) ($body['otp'] ?? '')) : '';
        if ($otp === '') {
            throw new TwoFactorException('otp_required');
        }
        if (!$this->twoFactor->verifyLogin($user, $otp)) {
            throw new TwoFactorException('otp_invalid');
        }
    }
}
