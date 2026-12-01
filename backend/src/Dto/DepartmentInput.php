<?php

namespace App\Dto;

use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Lead;
use App\Entity\Shot;
use App\Entity\User;
use Symfony\Component\Validator\Constraints as Assert;

final class DepartmentInput
{
    public function __construct(
        #[Assert\NotBlank, Assert\Length(max: 60)] public string $name = '',
        #[Assert\Regex('/^#[0-9a-fA-F]{6}$/', message: 'couleur hexadécimale attendue')] public string $color = '',
        #[Assert\Range(min: 0, max: 500)] public int $target = 0,
        #[Assert\NotBlank, Assert\Length(max: 300)] public string $description = '',
    ) {}
}
