<?php

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/** Append-only trail of security-relevant and content-changing actions. */
#[ORM\Entity]
#[ORM\Index(columns: ['at'])]
class AuditLog
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    public \DateTimeImmutable $at;

    public function __construct(
        #[ORM\Column(length: 180, nullable: true)]
        public ?string $userEmail,
        #[ORM\Column(length: 60)]
        public string $action,
        #[ORM\Column(length: 180)]
        public string $target,
        #[ORM\Column(length: 64)]
        public string $ip,
        #[ORM\Column(type: Types::JSON)]
        public array $details = [],
    ) {
        $this->at = new \DateTimeImmutable();
    }

    public function toArray(): array
    {
        return [
            'id' => $this->id, 'at' => $this->at->format(DATE_ATOM), 'userEmail' => $this->userEmail, 'action' => $this->action,
            'target' => $this->target, 'ip' => $this->ip, 'details' => $this->details,
        ];
    }
}
