<?php

namespace App;

use Symfony\Component\Console\Messenger\RunCommandMessage;
use Symfony\Component\Scheduler\Attribute\AsSchedule;
use Symfony\Component\Scheduler\RecurringMessage;
use Symfony\Component\Scheduler\Schedule as SymfonySchedule;
use Symfony\Component\Scheduler\ScheduleProviderInterface;
use Symfony\Contracts\Cache\CacheInterface;

/**
 * Recurring jobs, executed by the worker: `php bin/console messenger:consume async scheduler_default`.
 *  - 03:15 GDPR retention: delete project requests older than the configured retention period
 *  - 03:30 database backup with rotation
 */
#[AsSchedule]
class Schedule implements ScheduleProviderInterface
{
    public function __construct(private CacheInterface $cache) {}

    public function getSchedule(): SymfonySchedule
    {
        return (new SymfonySchedule())
            ->stateful($this->cache)          // missed runs are caught up after a restart
            ->processOnlyLastMissedRun(true)
            ->add(
                RecurringMessage::every('1 day', new RunCommandMessage('app:leads:purge'), from: new \DateTimeImmutable('03:15')),
                RecurringMessage::every('1 day', new RunCommandMessage('app:backup'), from: new \DateTimeImmutable('03:30')),
            );
    }
}
