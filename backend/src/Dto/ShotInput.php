<?php

namespace App\Dto;

use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Lead;
use App\Entity\Shot;
use App\Entity\User;
use Symfony\Component\Validator\Constraints as Assert;

final class ShotInput
{
    public function __construct(
        #[Assert\Range(min: 0, max: 180)] public float $start = 0,
        #[Assert\Range(min: 0, max: 180)] public float $end = 0,
        #[Assert\Regex('/^[a-z0-9-]{2,40}$/')] public string $roomId = '',
        #[Assert\Choice(choices: Shot::MOVES)] public string $move = 'dolly',
        #[Assert\NotBlank, Assert\Length(max: 300)] public string $image = '',
        #[Assert\Length(max: 300)] public string $voice = '',
        #[Assert\Length(max: 80)] public string $onScreen = '',
    ) {}
}
