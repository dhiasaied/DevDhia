<?php

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
class Department
{
    public function __construct(
        #[ORM\Id, ORM\Column(length: 40)]
        public readonly string $id,
        #[ORM\Column(length: 60)]
        public string $name,
        #[ORM\Column(length: 7)]
        public string $color,
        #[ORM\Column]
        public int $target,
        #[ORM\Column(length: 300)]
        public string $description,
        #[ORM\Column]
        public int $sort,
    ) {}

    public function toArray(): array
    {
        return ['id' => $this->id, 'name' => $this->name, 'color' => $this->color, 'target' => $this->target, 'description' => $this->description, 'sort' => $this->sort];
    }
}
