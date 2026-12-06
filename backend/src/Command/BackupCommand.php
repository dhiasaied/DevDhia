<?php

namespace App\Command;

use Doctrine\DBAL\Connection;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Process\Process;

/**
 * Database backup with rotation. SQLite: consistent copy through `VACUUM INTO`. PostgreSQL: `pg_dump -Fc`.
 * Files go to BACKUP_DIR; backups older than BACKUP_KEEP_DAYS are deleted. The last run is reported by /api/health/details.
 */
#[AsCommand(name: 'app:backup', description: 'Back up the database and rotate old backups')]
final class BackupCommand extends Command
{
    public function __construct(
        private Connection $db,
        #[Autowire('%env(resolve:BACKUP_DIR)%')] private string $dir,
        #[Autowire('%env(int:BACKUP_KEEP_DAYS)%')] private int $keepDays,
    ) {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        if (!is_dir($this->dir) && !mkdir($this->dir, 0750, true)) {
            $io->error("Cannot create {$this->dir}");
            return Command::FAILURE;
        }
        $stamp = date('Ymd-His');
        $params = $this->db->getParams();
        $driver = (string) ($params['driver'] ?? '');

        if (str_contains($driver, 'sqlite')) {
            $file = "{$this->dir}/devdhia-{$stamp}.sqlite";
            $this->db->executeStatement('VACUUM INTO ' . $this->db->quote($file));
        } elseif (str_contains($driver, 'pgsql')) {
            $file = "{$this->dir}/devdhia-{$stamp}.dump";
            $p = new Process(
                ['pg_dump', '-Fc', '-h', $params['host'] ?? 'localhost', '-p', (string) ($params['port'] ?? 5432), '-U', $params['user'] ?? '', '-f', $file, $params['dbname'] ?? ''],
                null, ['PGPASSWORD' => $params['password'] ?? ''], null, 600,
            );
            $p->run();
            if (!$p->isSuccessful()) {
                $io->error('pg_dump failed: ' . trim($p->getErrorOutput()));
                return Command::FAILURE;
            }
        } else {
            $io->error("Unsupported database driver: {$driver}");
            return Command::FAILURE;
        }

        $deleted = 0;
        foreach (glob("{$this->dir}/devdhia-*") ?: [] as $old) {
            if (filemtime($old) < time() - $this->keepDays * 86400) {
                unlink($old);
                $deleted++;
            }
        }
        $io->success(sprintf('Backup written: %s (%s KB). %d old backup(s) removed.', basename($file), number_format(filesize($file) / 1024, 1), $deleted));
        return Command::SUCCESS;
    }
}
