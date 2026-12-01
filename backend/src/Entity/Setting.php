<?php

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
class Setting
{
    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    public \DateTimeImmutable $updatedAt;

    public function __construct(
        #[ORM\Id, ORM\Column(name: 'setting_key', length: 60)]
        public readonly string $key,
        #[ORM\Column(type: Types::TEXT)]
        public string $value,
        #[ORM\Column]
        public bool $encrypted = false,
    ) {
        $this->updatedAt = new \DateTimeImmutable();
    }
}
