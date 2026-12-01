<?php

namespace App\Dto;

use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Lead;
use App\Entity\Shot;
use App\Entity\User;
use Symfony\Component\Validator\Constraints as Assert;

final class AiRequestInput
{
    public function __construct(
        #[Assert\Choice(choices: ['script', 'caption', 'hooks'])] public string $task = 'script',
        #[Assert\Positive] public int $episodeId = 0,
        #[Assert\Choice(choices: ['A', 'B'])] public string $variant = 'A',
        #[Assert\Length(max: 500)] public string $instructions = '',
    ) {}
}
