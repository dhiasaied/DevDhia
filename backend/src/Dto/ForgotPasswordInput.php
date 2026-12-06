<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final class ForgotPasswordInput
{
    public function __construct(
        #[Assert\NotBlank, Assert\Email(mode: 'strict'), Assert\Length(max: 180)] public string $email = '',
        #[Assert\Length(max: 2048)] public string $captcha = '',
    ) {}
}
