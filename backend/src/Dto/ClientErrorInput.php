<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/** A JavaScript error reported by the Angular app (error monitoring). */
final class ClientErrorInput
{
    public function __construct(
        #[Assert\NotBlank, Assert\Length(max: 500)] public string $message = '',
        #[Assert\Length(max: 300)] public string $path = '',
        #[Assert\Length(max: 4000)] public string $stack = '',
    ) {}
}
