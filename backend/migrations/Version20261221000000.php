<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/** Team members get a last name so every character has a unique full name. */
final class Version20261221000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add employee.last_name';
    }

    public function up(Schema $schema): void
    {
        $schema->getTable('employee')->addColumn('last_name', 'string', ['length' => 40, 'default' => '']);
    }

    public function down(Schema $schema): void
    {
        $schema->getTable('employee')->dropColumn('last_name');
    }
}
