<?php

namespace App\Service;

use App\Entity\PageView;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Cache\CacheItemPoolInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Cookie-less, privacy-friendly page analytics.
 * - Stored: daily views and daily unique visitors per path. Nothing else.
 * - Unique visitors: sha256(daily random salt + IP + user agent) kept only in the cache until midnight,
 *   never in the database; the salt is rotated every day, so visitors cannot be followed across days.
 * - Browsers sending Do-Not-Track or Global Privacy Control are not counted at all.
 */
final class Analytics
{
    public function __construct(
        private EntityManagerInterface $em,
        #[Autowire(service: 'cache.analytics')] private CacheItemPoolInterface $cache,
    ) {}

    /** Normalises an SPA path: no query string, no ids, max 120 chars. */
    public static function normalizePath(string $path): ?string
    {
        $path = '/' . ltrim((string) parse_url($path, PHP_URL_PATH), '/');
        if (str_starts_with($path, '/admin') || str_starts_with($path, '/reel') || str_starts_with($path, '/reset-password') || str_starts_with($path, '/api')) {
            return null; // private areas are never counted
        }
        $path = preg_replace('#/\d+(?=/|$)#', '/:id', $path) ?? $path;
        return mb_substr(rtrim($path, '/') ?: '/', 0, 120);
    }

    public function hit(string $path, string $ip, string $userAgent): void
    {
        $day = date('Y-m-d');
        $salt = $this->cache->getItem('analytics_salt_' . $day);
        if (!$salt->isHit()) {
            $salt->set(bin2hex(random_bytes(16)))->expiresAt(new \DateTimeImmutable('tomorrow'));
            $this->cache->save($salt);
        }
        $visitor = $this->cache->getItem('analytics_v_' . hash('sha256', $salt->get() . $ip . $userAgent . $path));
        $isNew = !$visitor->isHit();
        if ($isNew) {
            $visitor->set(1)->expiresAt(new \DateTimeImmutable('tomorrow'));
            $this->cache->save($visitor);
        }
        $row = $this->em->find(PageView::class, ['day' => $day, 'path' => $path]);
        if (!$row) {
            $row = new PageView($day, $path);
            $this->em->persist($row);
        }
        $row->views++;
        if ($isNew) {
            $row->visitors++;
        }
        $this->em->flush();
    }

    /** @return array{daily: array<array{day: string, views: int, visitors: int}>, pages: array<array{path: string, views: int, visitors: int}>} */
    public function stats(int $days = 30): array
    {
        $since = (new \DateTimeImmutable("-{$days} days"))->format('Y-m-d');
        $conn = $this->em->getConnection();
        $daily = $conn->fetchAllAssociative('SELECT day, SUM(views) AS views, SUM(visitors) AS visitors FROM page_view WHERE day >= ? GROUP BY day ORDER BY day', [$since]);
        $pages = $conn->fetchAllAssociative('SELECT path, SUM(views) AS views, SUM(visitors) AS visitors FROM page_view WHERE day >= ? GROUP BY path ORDER BY SUM(views) DESC LIMIT 10', [$since]);
        $cast = fn (array $r) => array_map(fn ($v) => is_numeric($v) ? (int) $v : $v, $r);
        return ['daily' => array_map($cast, $daily), 'pages' => array_map($cast, $pages)];
    }
}
