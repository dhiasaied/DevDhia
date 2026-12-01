<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Initial DevDhia schema, written with the Schema API so the same migration runs on
 * SQLite (local development) and PostgreSQL (production).
 */
final class Version20261201000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'DevDhia initial schema';
    }

    public function up(Schema $schema): void
    {
        $t = $schema->createTable('app_user');
        $t->addColumn('id', 'integer', ['autoincrement' => true]);
        $t->addColumn('email', 'string', ['length' => 180]);
        $t->addColumn('name', 'string', ['length' => 80]);
        $t->addColumn('role', 'string', ['length' => 10]);
        $t->addColumn('password', 'string', ['length' => 255]);
        $t->addColumn('disabled', 'boolean');
        $t->addColumn('failed_logins', 'integer');
        $t->addColumn('locked_until', 'datetime_immutable', ['notnull' => false]);
        $t->addColumn('last_login_at', 'datetime_immutable', ['notnull' => false]);
        $t->addColumn('session_version', 'integer');
        $t->addColumn('created_at', 'datetime_immutable');
        $t->setPrimaryKey(['id']);
        $t->addUniqueIndex(['email']);

        $t = $schema->createTable('department');
        $t->addColumn('id', 'string', ['length' => 40]);
        $t->addColumn('name', 'string', ['length' => 60]);
        $t->addColumn('color', 'string', ['length' => 7]);
        $t->addColumn('target', 'integer');
        $t->addColumn('description', 'string', ['length' => 300]);
        $t->addColumn('sort', 'integer');
        $t->setPrimaryKey(['id']);

        $t = $schema->createTable('room');
        $t->addColumn('id', 'string', ['length' => 40]);
        $t->addColumn('name', 'string', ['length' => 80]);
        $t->addColumn('level', 'smallint');
        $t->addColumn('grid_col', 'smallint');
        $t->addColumn('grid_row', 'smallint');
        $t->addColumn('cols', 'smallint');
        $t->addColumn('grid_rows', 'smallint');
        $t->addColumn('department_id', 'string', ['length' => 40, 'notnull' => false]);
        $t->addColumn('color', 'string', ['length' => 7]);
        $t->addColumn('props', 'json');
        $t->addColumn('description', 'string', ['length' => 300]);
        $t->addColumn('metrics', 'json');
        $t->setPrimaryKey(['id']);
        $t->addIndex(['department_id']);
        $t->addForeignKeyConstraint('department', ['department_id'], ['id'], ['onDelete' => 'SET NULL']);

        $t = $schema->createTable('employee');
        $t->addColumn('id', 'integer', ['autoincrement' => true]);
        $t->addColumn('updated_at', 'datetime_immutable');
        $t->addColumn('first_name', 'string', ['length' => 40]);
        $t->addColumn('role', 'string', ['length' => 60]);
        $t->addColumn('department_id', 'string', ['length' => 40]);
        $t->addColumn('team', 'string', ['length' => 40]);
        $t->addColumn('status', 'string', ['length' => 10]);
        $t->addColumn('status_text', 'string', ['length' => 80]);
        $t->setPrimaryKey(['id']);
        $t->addIndex(['department_id']);
        $t->addForeignKeyConstraint('department', ['department_id'], ['id'], ['onDelete' => 'RESTRICT']);

        $t = $schema->createTable('episode');
        $t->addColumn('id', 'integer', ['autoincrement' => true]);
        $t->addColumn('updated_at', 'datetime_immutable');
        $t->addColumn('number', 'integer');
        $t->addColumn('title', 'string', ['length' => 120]);
        $t->addColumn('hook', 'string', ['length' => 160]);
        $t->addColumn('format', 'string', ['length' => 10]);
        $t->addColumn('content', 'string', ['length' => 600]);
        $t->addColumn('status', 'string', ['length' => 10]);
        $t->addColumn('publish_date', 'date_immutable', ['notnull' => false]);
        $t->addColumn('caption', 'text');
        $t->addColumn('cta', 'string', ['length' => 80]);
        $t->setPrimaryKey(['id']);
        $t->addUniqueIndex(['number']);

        $t = $schema->createTable('shot');
        $t->addColumn('id', 'integer', ['autoincrement' => true]);
        $t->addColumn('episode_id', 'integer');
        $t->addColumn('position', 'integer');
        $t->addColumn('start_s', 'float');
        $t->addColumn('end_s', 'float');
        $t->addColumn('room_id', 'string', ['length' => 40]);
        $t->addColumn('move', 'string', ['length' => 10]);
        $t->addColumn('image', 'string', ['length' => 300]);
        $t->addColumn('voice', 'string', ['length' => 300]);
        $t->addColumn('on_screen', 'string', ['length' => 80]);
        $t->setPrimaryKey(['id']);
        $t->addIndex(['episode_id']);
        $t->addUniqueIndex(['episode_id', 'position']);
        $t->addForeignKeyConstraint('episode', ['episode_id'], ['id'], ['onDelete' => 'CASCADE']);

        $t = $schema->createTable('project_lead');
        $t->addColumn('id', 'integer', ['autoincrement' => true]);
        $t->addColumn('status', 'string', ['length' => 12]);
        $t->addColumn('triage', 'json', ['notnull' => false]);
        $t->addColumn('notes', 'text');
        $t->addColumn('created_at', 'datetime_immutable');
        $t->addColumn('name', 'string', ['length' => 80]);
        $t->addColumn('email', 'string', ['length' => 180]);
        $t->addColumn('company', 'string', ['length' => 120]);
        $t->addColumn('project_type', 'string', ['length' => 10]);
        $t->addColumn('budget', 'string', ['length' => 10]);
        $t->addColumn('deadline', 'string', ['length' => 40]);
        $t->addColumn('description', 'text');
        $t->setPrimaryKey(['id']);
        $t->addIndex(['status']);

        $t = $schema->createTable('setting');
        $t->addColumn('setting_key', 'string', ['length' => 60]);
        $t->addColumn('updated_at', 'datetime_immutable');
        $t->addColumn('value', 'text');
        $t->addColumn('encrypted', 'boolean');
        $t->setPrimaryKey(['setting_key']);

        $t = $schema->createTable('ai_generation');
        $t->addColumn('id', 'integer', ['autoincrement' => true]);
        $t->addColumn('created_at', 'datetime_immutable');
        $t->addColumn('user_id', 'integer', ['notnull' => false]);
        $t->addColumn('episode_id', 'integer', ['notnull' => false]);
        $t->addColumn('task', 'string', ['length' => 20]);
        $t->addColumn('model', 'string', ['length' => 60]);
        $t->addColumn('output', 'json');
        $t->addColumn('input_tokens', 'integer');
        $t->addColumn('output_tokens', 'integer');
        $t->setPrimaryKey(['id']);
        $t->addIndex(['episode_id']);
        $t->addIndex(['user_id']);
        $t->addForeignKeyConstraint('app_user', ['user_id'], ['id'], ['onDelete' => 'SET NULL']);
        $t->addForeignKeyConstraint('episode', ['episode_id'], ['id'], ['onDelete' => 'CASCADE']);

        $t = $schema->createTable('audit_log');
        $t->addColumn('id', 'integer', ['autoincrement' => true]);
        $t->addColumn('at', 'datetime_immutable');
        $t->addColumn('user_email', 'string', ['length' => 180, 'notnull' => false]);
        $t->addColumn('action', 'string', ['length' => 60]);
        $t->addColumn('target', 'string', ['length' => 180]);
        $t->addColumn('ip', 'string', ['length' => 64]);
        $t->addColumn('details', 'json');
        $t->setPrimaryKey(['id']);
        $t->addIndex(['at']);

        // PdoSessionHandler table (DB-backed sessions)
        $t = $schema->createTable('sessions');
        $t->addColumn('sess_id', 'string', ['length' => 128]);
        $t->addColumn('sess_data', 'blob');
        $t->addColumn('sess_lifetime', 'integer', ['unsigned' => true]);
        $t->addColumn('sess_time', 'integer', ['unsigned' => true]);
        $t->setPrimaryKey(['sess_id']);
        $t->addIndex(['sess_lifetime']);
    }

    public function down(Schema $schema): void
    {
        foreach (['sessions', 'audit_log', 'ai_generation', 'setting', 'project_lead', 'shot', 'episode', 'employee', 'room', 'department', 'app_user'] as $table) {
            $schema->dropTable($table);
        }
    }
}
