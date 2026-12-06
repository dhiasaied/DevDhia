<?php

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/** A project request sent from the public "Start a project" form. */
#[ORM\Entity]
#[ORM\Table(name: 'project_lead')]
#[ORM\Index(columns: ['status'])]
class Lead
{
    public const PROJECT_TYPES = ['web', 'mobile', 'desktop', 'game', 'design', 'other'];
    public const BUDGETS = ['<10k', '10-30k', '30-80k', '80k+', 'unknown'];
    public const STATUSES = ['new', 'qualified', 'contacted', 'won', 'lost'];

    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\Column(length: 12)]
    public string $status = 'new';

    /** AI triage: summary, departments involved, team, duration, risks, questions. */
    #[ORM\Column(type: Types::JSON, nullable: true)]
    public ?array $triage = null;

    #[ORM\Column(type: Types::TEXT)]
    public string $notes = '';

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    public \DateTimeImmutable $createdAt;

    /** pending → done | failed | skipped (AI not configured / over budget). Runs asynchronously (Messenger). */
    #[ORM\Column(length: 10, options: ['default' => 'skipped'])]
    public string $triageStatus = 'skipped';

    /** GDPR: when the visitor accepted the privacy policy, and which version. */
    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    public ?\DateTimeImmutable $consentAt = null;

    #[ORM\Column(length: 20, options: ['default' => ''])]
    public string $privacyVersion = '';

    public function __construct(
        #[ORM\Column(length: 80)]
        public string $name,
        #[ORM\Column(length: 180)]
        public string $email,
        #[ORM\Column(length: 120)]
        public string $company,
        #[ORM\Column(length: 10)]
        public string $projectType,
        #[ORM\Column(length: 10)]
        public string $budget,
        #[ORM\Column(length: 40)]
        public string $deadline,
        #[ORM\Column(type: Types::TEXT)]
        public string $description,
    ) {
        $this->createdAt = new \DateTimeImmutable();
        $this->consentAt = $this->createdAt;
    }

    public function getId(): ?int { return $this->id; }

    /** Public reference given to the client, e.g. DD-00042. */
    public function reference(): string
    {
        return sprintf('DD-%05d', $this->id ?? 0);
    }

    public function toArray(): array
    {
        return [
            'id' => $this->id, 'reference' => $this->reference(), 'name' => $this->name, 'email' => $this->email, 'company' => $this->company,
            'projectType' => $this->projectType, 'budget' => $this->budget, 'deadline' => $this->deadline,
            'description' => $this->description, 'status' => $this->status, 'triage' => $this->triage, 'triageStatus' => $this->triageStatus,
            'notes' => $this->notes, 'createdAt' => $this->createdAt->format(DATE_ATOM),
            'consentAt' => $this->consentAt?->format(DATE_ATOM), 'privacyVersion' => $this->privacyVersion,
        ];
    }
}
