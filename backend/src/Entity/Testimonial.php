<?php

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/** A client quote. Published only with the client's written consent (recorded by the editor). */
#[ORM\Entity]
#[ORM\Index(columns: ['published', 'sort'])]
class Testimonial
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    public \DateTimeImmutable $updatedAt;

    public function __construct(
        #[ORM\Column(length: 80)]
        public string $author,
        #[ORM\Column(length: 80)]
        public string $role = '',
        #[ORM\Column(length: 120)]
        public string $company = '',
        #[ORM\Column(length: 600)]
        public string $quote = '',
        #[ORM\Column(nullable: true)]
        public ?int $rating = null,
        #[ORM\Column]
        public bool $consent = false,
        #[ORM\Column]
        public bool $published = false,
        #[ORM\Column]
        public int $sort = 0,
    ) {
        $this->updatedAt = new \DateTimeImmutable();
    }

    public function getId(): ?int { return $this->id; }

    public function toArray(bool $admin = false): array
    {
        $a = ['id' => $this->id, 'author' => $this->author, 'role' => $this->role, 'company' => $this->company, 'quote' => $this->quote, 'rating' => $this->rating];
        return $admin ? $a + ['consent' => $this->consent, 'published' => $this->published, 'sort' => $this->sort, 'updatedAt' => $this->updatedAt->format(DATE_ATOM)] : $a;
    }
}
