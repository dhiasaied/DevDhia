<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final class AssistantMessage
{
    public function __construct(
        #[Assert\Choice(choices: ['user', 'assistant'])] public string $role = 'user',
        #[Assert\NotBlank, Assert\Length(max: 800, maxMessage: 'Messages are limited to 800 characters.')] public string $content = '',
    ) {}
}
