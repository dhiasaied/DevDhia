<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final class CaseStudyInput
{
    /**
     * @param string[] $services
     * @param string[] $results
     */
    public function __construct(
        #[Assert\NotBlank, Assert\Regex('/^[a-z0-9]+(-[a-z0-9]+)*$/', message: 'Lower-case letters, digits and dashes only.'), Assert\Length(max: 80)] public string $slug = '',
        #[Assert\NotBlank, Assert\Length(max: 120)] public string $title = '',
        #[Assert\Length(max: 120)] public string $client = '',
        #[Assert\Length(max: 80)] public string $industry = '',
        #[Assert\Count(max: 11), Assert\All([new Assert\Regex('/^[a-z0-9-]{2,40}$/')])] public array $services = [],
        #[Assert\NotBlank, Assert\Length(max: 300)] public string $summary = '',
        #[Assert\Length(max: 4000)] public string $challenge = '',
        #[Assert\Length(max: 4000)] public string $solution = '',
        #[Assert\Count(max: 8), Assert\All([new Assert\Length(max: 160)])] public array $results = [],
        #[Assert\Range(min: 1990, max: 2100)] public ?int $year = null,
        #[Assert\Length(max: 300), Assert\Regex('#^(https://.+)?$#', message: 'Use an https:// address.')] public string $url = '',
        public bool $published = false,
        #[Assert\Range(min: 0, max: 1000)] public int $sort = 0,
    ) {}
}
