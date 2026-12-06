<?php

namespace App\Controller;

use App\Entity\User;
use App\Service\Ai\AiBudget;
use App\Service\Settings;
use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Health checks. /api/health is public (status only, for load balancers and uptime monitors);
 * /api/health/details needs an administrator session or `Authorization: Bearer <HEALTH_TOKEN>`.
 */
final class HealthController extends AbstractController
{
    public function __construct(private Connection $db) {}

    #[Route('/api/health', methods: ['GET'])]
    public function health(): JsonResponse
    {
        $ok = $this->dbOk();
        return $this->json(['status' => $ok ? 'ok' : 'degraded', 'db' => $ok ? 'ok' : 'down', 'time' => date(DATE_ATOM)], $ok ? 200 : 503);
    }

    #[Route('/api/health/details', methods: ['GET'])]
    public function details(
        Request $request,
        Settings $settings,
        AiBudget $budget,
        #[Autowire('%env(default::HEALTH_TOKEN)%')] ?string $token,
        #[Autowire('%env(resolve:BACKUP_DIR)%')] string $backupDir,
        #[Autowire('%env(MAILER_DSN)%')] string $mailerDsn,
    ): JsonResponse {
        $user = $this->getUser();
        $bearer = (string) $request->headers->get('Authorization');
        $tokenOk = $token && hash_equals('Bearer ' . $token, $bearer);
        if (!$tokenOk && !($user instanceof User && $user->getRole() === 'admin')) {
            return $this->json(['error' => ['code' => 'not_found', 'message' => 'Resource not found']], 404);
        }

        $checks = ['db' => $this->dbOk() ? 'ok' : 'down'];
        try {
            $checks['queue'] = [
                'pending' => (int) $this->db->fetchOne("SELECT COUNT(*) FROM messenger_messages WHERE queue_name = 'default' AND delivered_at IS NULL"),
                'failed' => (int) $this->db->fetchOne("SELECT COUNT(*) FROM messenger_messages WHERE queue_name = 'failed'"),
                'oldestPendingMinutes' => ($oldest = $this->db->fetchOne("SELECT MIN(available_at) FROM messenger_messages WHERE queue_name = 'default' AND delivered_at IS NULL"))
                    ? (int) round((time() - strtotime((string) $oldest)) / 60) : 0,
            ];
        } catch (\Throwable) {
            $checks['queue'] = 'unavailable';
        }
        $backups = glob($backupDir . '/devdhia-*') ?: [];
        $last = $backups ? max(array_map('filemtime', $backups)) : null;
        $checks['backup'] = ['last' => $last ? date(DATE_ATOM, $last) : null, 'ageHours' => $last ? round((time() - $last) / 3600, 1) : null, 'count' => count($backups)];
        $checks['mailer'] = parse_url($mailerDsn, PHP_URL_SCHEME) ?: 'unknown';
        $checks['ai'] = ['configured' => $settings->anthropicKey()['key'] !== null, 'spentTodayUsd' => round($budget->spentTodayUsd(), 4), 'dailyBudgetUsd' => $settings->aiLimits()['dailyBudgetUsd']];
        $free = @disk_free_space($backupDir) ?: @disk_free_space(sys_get_temp_dir());
        $checks['diskFreeGb'] = $free ? round($free / 1024 ** 3, 1) : null;
        $checks['php'] = PHP_VERSION;

        $healthy = $checks['db'] === 'ok' && (!is_array($checks['queue']) || $checks['queue']['oldestPendingMinutes'] < 30);
        return $this->json(['status' => $healthy ? 'ok' : 'degraded', 'checks' => $checks, 'time' => date(DATE_ATOM)], $healthy ? 200 : 503);
    }

    private function dbOk(): bool
    {
        try {
            $this->db->executeQuery('SELECT 1');
            return true;
        } catch (\Throwable) {
            return false;
        }
    }
}
