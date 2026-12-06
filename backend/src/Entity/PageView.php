<?php

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * Privacy-friendly analytics: daily aggregates per path only. No cookies, no IP address, no user agent
 * and no visitor identifier are stored; unique visitors are counted with a salted hash kept in a cache
 * that expires the same day.
 */
#[ORM\Entity]
class PageView
{
    #[ORM\Column]
    public int $views = 0;

    #[ORM\Column]
    public int $visitors = 0;

    public function __construct(
        /** ISO date Y-m-d (a scalar identifier) */
        #[ORM\Id, ORM\Column(length: 10)]
        public readonly string $day,
        #[ORM\Id, ORM\Column(length: 120)]
        public readonly string $path,
    ) {}
}
