<?php

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Index(columns: ['department_id'])]
class Employee
{
    public const STATUSES = ['coding', 'meeting', 'review', 'break', 'off'];

    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $updatedAt;

    public function __construct(
        #[ORM\Column(length: 40)]
        public string $firstName,
        #[ORM\Column(length: 60)]
        public string $role,
        #[ORM\ManyToOne, ORM\JoinColumn(nullable: false, onDelete: 'RESTRICT')]
        public Department $department,
        #[ORM\Column(length: 40)]
        public string $team = '',
        #[ORM\Column(length: 10)]
        public string $status = 'coding',
        #[ORM\Column(length: 80)]
        public string $statusText = '',
        #[ORM\Column(length: 40, options: ['default' => ''])]
        public string $lastName = '',
    ) {
        $this->updatedAt = new \DateTimeImmutable();
    }

    public function getId(): ?int { return $this->id; }
    public function fullName(): string { return trim("{$this->firstName} {$this->lastName}"); }
    public function touch(): void { $this->updatedAt = new \DateTimeImmutable(); }

    public function toArray(): array
    {
        return [
            'id' => $this->id, 'firstName' => $this->firstName, 'lastName' => $this->lastName, 'role' => $this->role, 'departmentId' => $this->department->id,
            'team' => $this->team, 'status' => $this->status, 'statusText' => $this->statusText,
        ];
    }
}
