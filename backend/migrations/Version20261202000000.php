<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/** Phase 1: two-factor auth, password reset, GDPR consent, async triage, portfolio, AI usage, analytics, Messenger queue. */
final class Version20261202000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '2FA, password reset, consent, case studies, testimonials, AI usage, page views, messenger queue';
    }

    public function up(Schema $schema): void
    {
        $u = $schema->getTable('app_user');
        $u->addColumn('totp_secret', 'text', ['notnull' => false]);
        $u->addColumn('totp_enabled', 'boolean', ['default' => false]);
        $u->addColumn('totp_last_step', 'integer', ['notnull' => false]);
        $u->addColumn('backup_codes', 'json', ['notnull' => false]);
        $u->addColumn('reset_token_hash', 'string', ['length' => 64, 'notnull' => false]);
        $u->addColumn('reset_expires_at', 'datetime_immutable', ['notnull' => false]);

        $l = $schema->getTable('project_lead');
        $l->addColumn('triage_status', 'string', ['length' => 10, 'default' => 'skipped']);
        $l->addColumn('consent_at', 'datetime_immutable', ['notnull' => false]);
        $l->addColumn('privacy_version', 'string', ['length' => 20, 'default' => '']);

        $t = $schema->createTable('case_study');
        $t->addColumn('id', 'integer', ['autoincrement' => true]);
        $t->addColumn('updated_at', 'datetime_immutable');
        $t->addColumn('slug', 'string', ['length' => 80]);
        $t->addColumn('title', 'string', ['length' => 120]);
        $t->addColumn('client', 'string', ['length' => 120]);
        $t->addColumn('industry', 'string', ['length' => 80]);
        $t->addColumn('services', 'json');
        $t->addColumn('summary', 'string', ['length' => 300]);
        $t->addColumn('challenge', 'text');
        $t->addColumn('solution', 'text');
        $t->addColumn('results', 'json');
        $t->addColumn('year', 'integer', ['notnull' => false]);
        $t->addColumn('url', 'string', ['length' => 300]);
        $t->addColumn('published', 'boolean');
        $t->addColumn('sort', 'integer');
        $t->setPrimaryKey(['id']);
        $t->addUniqueIndex(['slug']);
        $t->addIndex(['published', 'sort']);

        $t = $schema->createTable('testimonial');
        $t->addColumn('id', 'integer', ['autoincrement' => true]);
        $t->addColumn('updated_at', 'datetime_immutable');
        $t->addColumn('author', 'string', ['length' => 80]);
        $t->addColumn('role', 'string', ['length' => 80]);
        $t->addColumn('company', 'string', ['length' => 120]);
        $t->addColumn('quote', 'string', ['length' => 600]);
        $t->addColumn('rating', 'integer', ['notnull' => false]);
        $t->addColumn('consent', 'boolean');
        $t->addColumn('published', 'boolean');
        $t->addColumn('sort', 'integer');
        $t->setPrimaryKey(['id']);
        $t->addIndex(['published', 'sort']);

        $t = $schema->createTable('ai_usage');
        $t->addColumn('day', 'string', ['length' => 10]);
        $t->addColumn('feature', 'string', ['length' => 20]);
        $t->addColumn('requests', 'integer');
        $t->addColumn('failures', 'integer');
        $t->addColumn('input_tokens', 'integer');
        $t->addColumn('output_tokens', 'integer');
        $t->addColumn('cost_micro_usd', 'bigint');
        $t->setPrimaryKey(['day', 'feature']);

        $t = $schema->createTable('page_view');
        $t->addColumn('day', 'string', ['length' => 10]);
        $t->addColumn('path', 'string', ['length' => 120]);
        $t->addColumn('views', 'integer');
        $t->addColumn('visitors', 'integer');
        $t->setPrimaryKey(['day', 'path']);

        // Symfony Messenger (Doctrine transport, auto_setup disabled)
        $t = $schema->createTable('messenger_messages');
        $t->addColumn('id', 'bigint', ['autoincrement' => true]);
        $t->addColumn('body', 'text');
        $t->addColumn('headers', 'text');
        $t->addColumn('queue_name', 'string', ['length' => 190]);
        $t->addColumn('created_at', 'datetime_immutable');
        $t->addColumn('available_at', 'datetime_immutable');
        $t->addColumn('delivered_at', 'datetime_immutable', ['notnull' => false]);
        $t->setPrimaryKey(['id']);
        $t->addIndex(['queue_name', 'available_at', 'delivered_at', 'id']);
    }

    public function postUp(Schema $schema): void
    {
        // existing requests: consent was given on the form at creation time
        $this->connection->executeStatement('UPDATE project_lead SET consent_at = created_at WHERE consent_at IS NULL');
    }

    public function down(Schema $schema): void
    {
        foreach (['messenger_messages', 'page_view', 'ai_usage', 'testimonial', 'case_study'] as $table) {
            $schema->dropTable($table);
        }
        foreach (['triage_status', 'consent_at', 'privacy_version'] as $c) {
            $schema->getTable('project_lead')->dropColumn($c);
        }
        foreach (['totp_secret', 'totp_enabled', 'totp_last_step', 'backup_codes', 'reset_token_hash', 'reset_expires_at'] as $c) {
            $schema->getTable('app_user')->dropColumn($c);
        }
    }
}
