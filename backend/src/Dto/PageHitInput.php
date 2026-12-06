<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final class PageHitInput
{
    public function __construct(
        #[Assert\NotBlank, Assert\Length(max: 300)] public string $path = '/',
    ) {}
}
