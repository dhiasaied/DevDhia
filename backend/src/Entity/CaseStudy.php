<?php

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/** A portfolio entry shown on the public "Work" page. Only real, client-approved projects belong here. */
#[ORM\Entity]
#[ORM\Index(columns: ['published', 'sort'])]
class CaseStudy
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    public \DateTimeImmutable $updatedAt;

    public function __construct(
        #[ORM\Column(length: 80, unique: true)]
        public string $slug,
        #[ORM\Column(length: 120)]
        public string $title,
        #[ORM\Column(length: 120)]
        public string $client = '',
        #[ORM\Column(length: 80)]
        public string $industry = '',
        /** @var string[] department ids involved (web, mobile, games…) */
        #[ORM\Column(type: Types::JSON)]
        public array $services = [],
        #[ORM\Column(length: 300)]
        public string $summary = '',
        #[ORM\Column(type: Types::TEXT)]
        public string $challenge = '',
        #[ORM\Column(type: Types::TEXT)]
        public string $solution = '',
        /** @var string[] measurable outcomes */
        #[ORM\Column(type: Types::JSON)]
        public array $results = [],
        #[ORM\Column(nullable: true)]
        public ?int $year = null,
        #[ORM\Column(length: 300)]
        public string $url = '',
        #[ORM\Column]
        public bool $published = false,
        #[ORM\Column]
        public int $sort = 0,
    ) {
        $this->updatedAt = new \DateTimeImmutable();
    }

    public function getId(): ?int { return $this->id; }

    public function toArray(): array
    {
        return [
            'id' => $this->id, 'slug' => $this->slug, 'title' => $this->title, 'client' => $this->client, 'industry' => $this->industry,
            'services' => $this->services, 'summary' => $this->summary, 'challenge' => $this->challenge, 'solution' => $this->solution,
            'results' => $this->results, 'year' => $this->year, 'url' => $this->url, 'published' => $this->published, 'sort' => $this->sort,
            'updatedAt' => $this->updatedAt->format(DATE_ATOM),
        ];
    }
}
