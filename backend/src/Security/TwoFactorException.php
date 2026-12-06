<?php

namespace App\Security;

use Symfony\Component\Security\Core\Exception\AuthenticationException;

/** Password was right, but the account needs (or got a wrong) second factor. */
final class TwoFactorException extends AuthenticationException
{
    public function __construct(public readonly string $reason)
    {
        parent::__construct($reason);
    }

    public function getMessageKey(): string
    {
        return $this->reason === 'otp_required'
            ? 'Enter the 6-digit code from your authenticator app.'
            : 'Invalid authentication code.';
    }
}
