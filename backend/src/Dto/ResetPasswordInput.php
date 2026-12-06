<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final class ResetPasswordInput
{
    public function __construct(
        #[Assert\NotBlank, Assert\Length(min: 20, max: 200)] public string $token = '',
        #[Assert\NotBlank, PasswordPolicy] public string $password = '',
    ) {}
}
