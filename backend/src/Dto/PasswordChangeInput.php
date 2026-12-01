<?php

namespace App\Dto;

use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Lead;
use App\Entity\Shot;
use App\Entity\User;
use Symfony\Component\Validator\Constraints as Assert;

final class PasswordChangeInput
{
    public function __construct(
        #[Assert\NotBlank] public string $current = '',
        #[Assert\NotBlank, PasswordPolicy] public string $next = '',
    ) {}
}
