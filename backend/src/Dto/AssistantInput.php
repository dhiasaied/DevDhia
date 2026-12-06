<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final class AssistantInput
{
    /** @param AssistantMessage[] $messages */
    public function __construct(
        #[Assert\Count(min: 1, max: 12), Assert\Valid] public array $messages = [],
        /** Cloudflare Turnstile token, required once per conversation */
        #[Assert\Length(max: 2048)] public string $captcha = '',
    ) {}
}
