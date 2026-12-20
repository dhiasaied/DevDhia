<?php

namespace App\Dto;

use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Lead;
use App\Entity\Shot;
use App\Entity\User;
use Symfony\Component\Validator\Constraints as Assert;

final class EmployeeInput
{
    public function __construct(
        #[Assert\NotBlank, Assert\Length(max: 40)] public string $firstName = '',
        #[Assert\NotBlank, Assert\Length(max: 60)] public string $role = '',
        #[Assert\NotBlank, Assert\Regex('/^[a-z0-9-]{2,40}$/')] public string $departmentId = '',
        #[Assert\Length(max: 40)] public string $team = '',
        #[Assert\Choice(choices: Employee::STATUSES)] public string $status = 'coding',
        #[Assert\Length(max: 80)] public string $statusText = '',
        #[Assert\Length(max: 40)] public string $lastName = '',
    ) {}
}
