<?php

namespace App\Command;

use App\Service\Audit;
use App\Service\Settings;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/** GDPR storage limitation: deletes project requests older than the retention period (AI settings › Privacy). */
#[AsCommand(name: 'app:leads:purge', description: 'Delete project requests older than the retention period')]
final class PurgeLeadsCommand extends Command
{
    public function __construct(private EntityManagerInterface $em, private Settings $settings, private Audit $audit)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addOption('dry-run', null, InputOption::VALUE_NONE, 'Only count what would be deleted');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $months = $this->settings->leadRetentionMonths();
        $cutoff = new \DateTimeImmutable("-{$months} months");
        $qb = $this->em->createQueryBuilder()->from('App\Entity\Lead', 'l')->where('l.createdAt < :c')->setParameter('c', $cutoff)
            // won requests became client records (contract basis): they leave the lead retention schedule
            ->andWhere('l.status != :won')->setParameter('won', 'won');
        $count = (int) (clone $qb)->select('COUNT(l.id)')->getQuery()->getSingleScalarResult();
        if (!$input->getOption('dry-run') && $count > 0) {
            $qb->delete()->getQuery()->execute();
            $this->audit->log('lead.retention_purge', "{$count} requests", ['before' => $cutoff->format('Y-m-d'), 'months' => $months], 'system');
        }
        (new SymfonyStyle($input, $output))->success(sprintf('%s %d project request(s) older than %d months (won requests are kept).', $input->getOption('dry-run') ? 'Would delete' : 'Deleted', $count, $months));
        return Command::SUCCESS;
    }
}
