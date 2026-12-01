<?php

namespace App\Dto;

use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Lead;
use App\Entity\Shot;
use App\Entity\User;
use Symfony\Component\Validator\Constraints as Assert;

final class EpisodeInput
{
    public function __construct(
        #[Assert\NotBlank, Assert\Length(max: 120)] public string $title = '',
        #[Assert\NotBlank, Assert\Length(max: 160)] public string $hook = '',
        #[Assert\Choice(choices: Episode::FORMATS)] public string $format = 'screen',
        #[Assert\NotBlank, Assert\Length(max: 600)] public string $content = '',
        #[Assert\Choice(choices: Episode::STATUSES)] public string $status = 'idea',
        #[Assert\Date] public ?string $publishDate = null,
        #[Assert\Length(max: 2200)] public string $caption = '',
        #[Assert\Length(max: 80)] public string $cta = '',
    ) {}
}
