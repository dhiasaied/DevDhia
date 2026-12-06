<?php

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/** Daily AI consumption per feature: enforces the daily budget and feeds the cost dashboard. */
#[ORM\Entity]
class AiUsage
{
    #[ORM\Column]
    public int $requests = 0;

    #[ORM\Column]
    public int $failures = 0;

    #[ORM\Column]
    public int $inputTokens = 0;

    #[ORM\Column]
    public int $outputTokens = 0;

    /** Estimated cost in micro-dollars (1 USD = 1 000 000). */
    #[ORM\Column(type: Types::BIGINT)]
    public string $costMicroUsd = '0';

    public function __construct(
        /** ISO date Y-m-d (a scalar identifier) */
        #[ORM\Id, ORM\Column(length: 10)]
        public readonly string $day,
        #[ORM\Id, ORM\Column(length: 20)]
        public readonly string $feature,
    ) {}

    public function costUsd(): float
    {
        return ((int) $this->costMicroUsd) / 1_000_000;
    }
}
