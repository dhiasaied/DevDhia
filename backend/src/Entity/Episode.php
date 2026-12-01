<?php

namespace App\Entity;

use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
class Episode
{
    public const FORMATS = ['screen', 'facecam', 'staged', 'quiz'];
    public const STATUSES = ['idea', 'scripted', 'produced', 'published'];

    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    /** @var Collection<int, Shot> */
    #[ORM\OneToMany(targetEntity: Shot::class, mappedBy: 'episode', cascade: ['persist', 'remove'], orphanRemoval: true)]
    #[ORM\OrderBy(['position' => 'ASC'])]
    private Collection $shots;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    public \DateTimeImmutable $updatedAt;

    public function __construct(
        #[ORM\Column(unique: true)]
        public int $number,
        #[ORM\Column(length: 120)]
        public string $title,
        #[ORM\Column(length: 160)]
        public string $hook,
        #[ORM\Column(length: 10)]
        public string $format,
        #[ORM\Column(length: 600)]
        public string $content,
        #[ORM\Column(length: 10)]
        public string $status = 'idea',
        #[ORM\Column(type: Types::DATE_IMMUTABLE, nullable: true)]
        public ?\DateTimeImmutable $publishDate = null,
        #[ORM\Column(type: Types::TEXT)]
        public string $caption = '',
        #[ORM\Column(length: 80)]
        public string $cta = '',
    ) {
        $this->shots = new ArrayCollection();
        $this->updatedAt = new \DateTimeImmutable();
    }

    public function getId(): ?int { return $this->id; }

    /** @return Collection<int, Shot> */
    public function getShots(): Collection { return $this->shots; }

    /** @param array<array<string,mixed>> $shots */
    public function replaceShots(array $shots): void
    {
        $this->shots->clear();
        foreach (array_values($shots) as $pos => $s) {
            $this->shots->add(new Shot($this, $pos, (float) $s['start'], (float) $s['end'], $s['roomId'], $s['move'], $s['image'], $s['voice'], $s['onScreen']));
        }
        $this->updatedAt = new \DateTimeImmutable();
    }

    public function toArray(bool $withShots = false): array
    {
        $a = [
            'id' => $this->id, 'number' => $this->number, 'title' => $this->title, 'hook' => $this->hook, 'format' => $this->format,
            'content' => $this->content, 'status' => $this->status, 'publishDate' => $this->publishDate?->format('Y-m-d'),
            'caption' => $this->caption, 'cta' => $this->cta, 'updatedAt' => $this->updatedAt->format(DATE_ATOM),
            'shotCount' => $this->shots->count(),
        ];
        if ($withShots) {
            $a['shots'] = array_map(fn (Shot $s) => $s->toArray(), $this->shots->toArray());
        }
        return $a;
    }
}
