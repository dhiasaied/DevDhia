<?php

namespace App\Dto;

use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Lead;
use App\Entity\Shot;
use App\Entity\User;
use Symfony\Component\Validator\Constraints as Assert;

final class SettingsInput
{
    public function __construct(
        #[Assert\Regex('/^(sk-ant-[A-Za-z0-9_-]{20,})?$/', message: 'Format de clé Anthropic invalide')] public string $anthropicApiKey = '',
        public bool $clearApiKey = false,
        #[Assert\Regex('/^claude-[a-z0-9-]+$/'), Assert\Length(max: 60)] public string $aiModel = 'claude-opus-5-5',
    ) {}
}
