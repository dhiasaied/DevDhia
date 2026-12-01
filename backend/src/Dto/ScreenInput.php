<?php

namespace App\Dto;

use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Lead;
use App\Entity\Shot;
use App\Entity\User;
use Symfony\Component\Validator\Constraints as Assert;

final class ScreenInput
{
    /** @param MetricInput[] $metrics */
    public function __construct(
        #[Assert\Count(min: 1, max: 6), Assert\Valid] public array $metrics = [],
    ) {}
}
