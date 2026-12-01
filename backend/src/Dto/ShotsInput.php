<?php

namespace App\Dto;

use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Lead;
use App\Entity\Shot;
use App\Entity\User;
use Symfony\Component\Validator\Constraints as Assert;

final class ShotsInput
{
    /** @param ShotInput[] $shots */
    public function __construct(
        #[Assert\Count(max: 40), Assert\Valid] public array $shots = [],
    ) {}
}
