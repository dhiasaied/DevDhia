<?php

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\UniqueConstraint(columns: ['episode_id', 'position'])]
class Shot
{
    public const MOVES = ['orbit', 'dolly', 'track', 'screen', 'fpv', 'pullback'];

    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    public function __construct(
        #[ORM\ManyToOne(inversedBy: 'shots'), ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
        public Episode $episode,
        #[ORM\Column]
        public int $position,
        #[ORM\Column(name: 'start_s')]
        public float $start,
        #[ORM\Column(name: 'end_s')]
        public float $end,
        #[ORM\Column(length: 40)]
        public string $roomId,
        #[ORM\Column(length: 10)]
        public string $move,
        #[ORM\Column(length: 300)]
        public string $image,
        #[ORM\Column(length: 300)]
        public string $voice,
        #[ORM\Column(length: 80)]
        public string $onScreen,
    ) {}

    public function toArray(): array
    {
        return [
            'id' => $this->id, 'start' => $this->start, 'end' => $this->end, 'roomId' => $this->roomId, 'move' => $this->move,
            'image' => $this->image, 'voice' => $this->voice, 'onScreen' => $this->onScreen,
        ];
    }
}
