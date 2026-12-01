<?php

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Index(columns: ['episode_id'])]
class AiGeneration
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    public \DateTimeImmutable $createdAt;

    public function __construct(
        #[ORM\ManyToOne, ORM\JoinColumn(onDelete: 'SET NULL')]
        public ?User $user,
        #[ORM\ManyToOne, ORM\JoinColumn(onDelete: 'CASCADE')]
        public ?Episode $episode,
        #[ORM\Column(length: 20)]
        public string $task,
        #[ORM\Column(length: 60)]
        public string $model,
        #[ORM\Column(type: Types::JSON)]
        public array $output,
        #[ORM\Column]
        public int $inputTokens = 0,
        #[ORM\Column]
        public int $outputTokens = 0,
    ) {
        $this->createdAt = new \DateTimeImmutable();
    }

    public function getId(): ?int { return $this->id; }

    public function toArray(): array
    {
        return [
            'id' => $this->id, 'task' => $this->task, 'model' => $this->model, 'data' => $this->output,
            'usage' => ['input' => $this->inputTokens, 'output' => $this->outputTokens],
            'createdAt' => $this->createdAt->format(DATE_ATOM), 'by' => $this->user?->getEmail(),
        ];
    }
}
