<?php

namespace App\Service\Ai;

use App\Entity\AiUsage;
use App\Service\Settings;
use Doctrine\ORM\EntityManagerInterface;

/**
 * Daily AI usage and cost control. Every call is recorded per feature; when today's estimated spend
 * reaches the budget set in AI settings, new calls are refused until midnight (server time).
 */
final class AiBudget
{
    /** USD per million tokens [input, output] — Anthropic list prices. */
    public const PRICES = [
        'claude-fable-5-2' => [8.0, 40.0],
        'claude-opus-5-5' => [4.0, 20.0],
        'claude-opus-5' => [5.0, 25.0],
        'claude-sonnet-5-5' => [2.0, 10.0],
        'claude-haiku-5-5' => [0.10, 0.50],
    ];

    public function __construct(private EntityManagerInterface $em, private Settings $settings) {}

    public static function costMicroUsd(string $model, int $input, int $output): int
    {
        [$in, $out] = self::PRICES[$model] ?? self::PRICES['claude-opus-5-5'];
        // $/MTok × tokens = micro-dollars
        return (int) round($input * $in + $output * $out);
    }

    public function spentTodayUsd(): float
    {
        $micro = (int) $this->em->createQuery('SELECT COALESCE(SUM(u.costMicroUsd), 0) FROM App\Entity\AiUsage u WHERE u.day = :d')
            ->setParameter('d', self::today())->getSingleScalarResult();
        return $micro / 1_000_000;
    }

    public function requestsToday(string $feature): int
    {
        return $this->row($feature, false)?->requests ?? 0;
    }

    /** Throws when today's budget is exhausted. */
    public function assertAvailable(): void
    {
        $budget = $this->settings->aiLimits()['dailyBudgetUsd'];
        if ($budget <= 0 || $this->spentTodayUsd() >= $budget) {
            throw new AiException(429, 'ai_budget_exceeded', "Today's AI budget has been reached. It resets at midnight, or an administrator can raise it in AI settings.");
        }
    }

    public function record(string $feature, string $model, int $input, int $output): void
    {
        $row = $this->row($feature, true);
        $row->requests++;
        $row->inputTokens += $input;
        $row->outputTokens += $output;
        $row->costMicroUsd = (string) ((int) $row->costMicroUsd + self::costMicroUsd($model, $input, $output));
        $this->em->flush();
    }

    public function recordFailure(string $feature): void
    {
        $this->row($feature, true)->failures++;
        $this->em->flush();
    }

    /** @return array<array{day: string, feature: string, requests: int, failures: int, inputTokens: int, outputTokens: int, costUsd: float}> */
    public function history(int $days = 30): array
    {
        $rows = $this->em->createQuery('SELECT u FROM App\Entity\AiUsage u WHERE u.day >= :since ORDER BY u.day ASC')
            ->setParameter('since', (new \DateTimeImmutable("-{$days} days"))->format('Y-m-d'))->getResult();
        return array_map(fn (AiUsage $u) => [
            'day' => $u->day, 'feature' => $u->feature, 'requests' => $u->requests, 'failures' => $u->failures,
            'inputTokens' => $u->inputTokens, 'outputTokens' => $u->outputTokens, 'costUsd' => round($u->costUsd(), 4),
        ], $rows);
    }

    private function row(string $feature, bool $create): ?AiUsage
    {
        $day = self::today();
        $row = $this->em->find(AiUsage::class, ['day' => $day, 'feature' => $feature]);
        if (!$row && $create) {
            $row = new AiUsage($day, $feature);
            $this->em->persist($row);
        }
        return $row;
    }

    private static function today(): string
    {
        return date('Y-m-d');
    }
}
