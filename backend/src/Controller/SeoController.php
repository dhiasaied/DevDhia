<?php

namespace App\Controller;

use App\Entity\CaseStudy;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

/** sitemap.xml and robots.txt for search engines (public pages only; the back-office is disallowed). */
final class SeoController extends AbstractController
{
    public const PAGES = ['/' => '1.0', '/services' => '0.9', '/work' => '0.8', '/project' => '0.9', '/contact' => '0.7', '/privacy' => '0.3'];

    public function __construct(#[Autowire('%env(APP_URL)%')] private string $appUrl) {}

    #[Route('/sitemap.xml', methods: ['GET'])]
    public function sitemap(EntityManagerInterface $em): Response
    {
        $base = rtrim($this->appUrl, '/');
        $urls = [];
        foreach (self::PAGES as $path => $priority) {
            $urls[] = ['loc' => $base . ($path === '/' ? '/' : $path), 'priority' => $priority, 'lastmod' => null];
        }
        foreach ($em->getRepository(CaseStudy::class)->findBy(['published' => true]) as $c) {
            $urls[] = ['loc' => "{$base}/work/{$c->slug}", 'priority' => '0.6', 'lastmod' => $c->updatedAt->format('Y-m-d')];
        }
        $xml = '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
        foreach ($urls as $u) {
            $xml .= '  <url><loc>' . htmlspecialchars($u['loc'], ENT_XML1) . '</loc>'
                . ($u['lastmod'] ? "<lastmod>{$u['lastmod']}</lastmod>" : '')
                . "<priority>{$u['priority']}</priority></url>\n";
        }
        $xml .= '</urlset>' . "\n";
        return new Response($xml, 200, ['Content-Type' => 'application/xml; charset=UTF-8', 'Cache-Control' => 'public, max-age=3600']);
    }

    #[Route('/robots.txt', methods: ['GET'])]
    public function robots(): Response
    {
        $base = rtrim($this->appUrl, '/');
        $body = "User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /reel\nDisallow: /login\nDisallow: /reset-password\nDisallow: /api/\n\nSitemap: {$base}/sitemap.xml\n";
        return new Response($body, 200, ['Content-Type' => 'text/plain; charset=UTF-8', 'Cache-Control' => 'public, max-age=3600']);
    }
}
