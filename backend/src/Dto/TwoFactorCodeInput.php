<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final class TwoFactorCodeInput
{
    public function __construct(
        #[Assert\NotBlank, Assert\Regex('/^\d{6}$/', message: 'Enter the 6-digit code.')] public string $code = '',
        /** required to disable 2FA */
        #[Assert\Length(max: 200)] public string $password = '',
    ) {}
}
