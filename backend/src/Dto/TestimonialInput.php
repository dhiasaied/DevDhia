<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final class TestimonialInput
{
    public function __construct(
        #[Assert\NotBlank, Assert\Length(max: 80)] public string $author = '',
        #[Assert\Length(max: 80)] public string $role = '',
        #[Assert\Length(max: 120)] public string $company = '',
        #[Assert\NotBlank, Assert\Length(min: 10, max: 600)] public string $quote = '',
        #[Assert\Range(min: 1, max: 5)] public ?int $rating = null,
        /** the client agreed in writing to publication */
        public bool $consent = false,
        public bool $published = false,
        #[Assert\Range(min: 0, max: 1000)] public int $sort = 0,
    ) {}
}
