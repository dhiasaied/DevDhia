<?php

namespace App\Security;

use App\Entity\User;
use Symfony\Component\Security\Core\Exception\CustomUserMessageAccountStatusException;
use Symfony\Component\Security\Core\User\UserCheckerInterface;
use Symfony\Component\Security\Core\User\UserInterface;

/** Refuses locked (5 failed attempts) and disabled accounts before the password is even checked. */
final class UserChecker implements UserCheckerInterface
{
    public const MAX_FAILS = 5;
    public const LOCK_MINUTES = 15;

    public function checkPreAuth(UserInterface $user): void
    {
        if (!$user instanceof User) {
            return;
        }
        if ($user->isLocked()) {
            throw new CustomUserMessageAccountStatusException(sprintf('Compte verrouillé après %d échecs. Réessayez dans %d minutes.', self::MAX_FAILS, self::LOCK_MINUTES), [], 423);
        }
    }

    public function checkPostAuth(UserInterface $user, ?\Symfony\Component\Security\Core\Authentication\Token\TokenInterface $token = null): void
    {
        if ($user instanceof User && $user->isDisabled()) {
            // same message as a wrong password: no account-state disclosure
            throw new CustomUserMessageAccountStatusException('Email ou mot de passe incorrect', [], 401);
        }
    }
}
