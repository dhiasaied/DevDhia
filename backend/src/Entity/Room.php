<?php

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
class Room
{
    public function __construct(
        #[ORM\Id, ORM\Column(length: 40)]
        public readonly string $id,
        #[ORM\Column(length: 80)]
        public string $name,
        #[ORM\Column(type: Types::SMALLINT)]
        public int $level,
        #[ORM\Column(name: 'grid_col', type: Types::SMALLINT)]
        public int $col,
        #[ORM\Column(name: 'grid_row', type: Types::SMALLINT)]
        public int $row,
        #[ORM\Column(type: Types::SMALLINT)]
        public int $cols,
        #[ORM\Column(name: 'grid_rows', type: Types::SMALLINT)]
        public int $rows,
        #[ORM\ManyToOne, ORM\JoinColumn(onDelete: 'SET NULL')]
        public ?Department $department,
        #[ORM\Column(length: 7)]
        public string $color,
        /** @var string[] */
        #[ORM\Column(type: Types::JSON)]
        public array $props,
        #[ORM\Column(length: 300)]
        public string $description,
        /** @var array<array{label:string,value:string}> */
        #[ORM\Column(type: Types::JSON)]
        public array $metrics = [],
    ) {}

    public function toArray(): array
    {
        return [
            'id' => $this->id, 'name' => $this->name, 'level' => $this->level, 'col' => $this->col, 'row' => $this->row,
            'cols' => $this->cols, 'rows' => $this->rows, 'departmentId' => $this->department?->id, 'color' => $this->color,
            'props' => $this->props, 'description' => $this->description, 'metrics' => $this->metrics,
        ];
    }
}
