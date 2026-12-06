<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/** AI settings: key (encrypted at rest), model, daily cost budget, public assistant, and GDPR retention. */
final class SettingsInput
{
    public function __construct(
        #[Assert\Regex('/^(sk-ant-[A-Za-z0-9_-]{20,})?$/', message: 'Invalid Anthropic API key format.')] public string $anthropicApiKey = '',
        public bool $clearApiKey = false,
        #[Assert\Choice(choices: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-fable-5-2'], message: 'Unsupported model.')] public string $aiModel = 'claude-opus-5-5',
        #[Assert\Range(min: 0, max: 1000)] public float $dailyBudgetUsd = 5.0,
        public bool $assistantEnabled = true,
        #[Assert\Range(min: 0, max: 100000)] public int $assistantDailyMessages = 300,
        #[Assert\Range(min: 1, max: 120)] public int $leadRetentionMonths = 24,
    ) {}
}
