<?php

namespace App\Dto;

use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Lead;
use App\Entity\Shot;
use App\Entity\User;
use Symfony\Component\Validator\Constraints as Assert;

final class UserCreateInput
{
    public function __construct(
        #[Assert\NotBlank, Assert\Email(mode: 'strict'), Assert\Length(max: 180)] public string $email = '',
        #[Assert\NotBlank, Assert\Length(max: 80)] public string $name = '',
        #[Assert\Choice(choices: ['admin', 'editor', 'viewer'])] public string $role = 'viewer',
        #[Assert\NotBlank, PasswordPolicy] public string $password = '',
    ) {}
}
