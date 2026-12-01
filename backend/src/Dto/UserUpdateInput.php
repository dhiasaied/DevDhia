<?php

namespace App\Dto;

use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Lead;
use App\Entity\Shot;
use App\Entity\User;
use Symfony\Component\Validator\Constraints as Assert;

final class UserUpdateInput
{
    public function __construct(
        #[Assert\NotBlank, Assert\Length(max: 80)] public string $name = '',
        #[Assert\Choice(choices: ['admin', 'editor', 'viewer'])] public string $role = 'viewer',
        public bool $disabled = false,
        /** optional reset; checked against PasswordPolicy by the controller when not empty */
        #[Assert\Length(max: 200)] public string $password = '',
    ) {}
}
