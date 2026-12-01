<?php

namespace App\Dto;

use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Lead;
use App\Entity\Shot;
use App\Entity\User;
use Symfony\Component\Validator\Constraints as Assert;

final class MetricInput
{
    public function __construct(
        #[Assert\NotBlank, Assert\Length(max: 60)] public string $label = '',
        #[Assert\NotBlank, Assert\Length(max: 40)] public string $value = '',
    ) {}
}
