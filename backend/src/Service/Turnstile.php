<?php

namespace App\Service;

use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Contracts\HttpClient\HttpClientInterface;

/** Server-side verification of Cloudflare Turnstile tokens (the CAPTCHA on public forms). */
final class Turnstile
{
    public function __construct(
        private HttpClientInterface $http,
        private LoggerInterface $logger,
        #[Autowire('%env(TURNSTILE_SECRET_KEY)%')] private string $secret,
        #[Autowire('%env(TURNSTILE_SITE_KEY)%')] private string $siteKey,
    ) {}

    public function siteKey(): string
    {
        return $this->siteKey;
    }

    public function verify(?string $token, ?string $ip): bool
    {
        if ($token === null || $token === '' || strlen($token) > 2048) {
            return false;
        }
        try {
            $res = $this->http->request('POST', 'https://challenges.cloudflare.com/turnstile/v0/siteverify', [
                'body' => ['secret' => $this->secret, 'response' => $token, 'remoteip' => $ip ?? ''],
                'timeout' => 8,
            ])->toArray(false);
            return ($res['success'] ?? false) === true;
        } catch (\Throwable $e) {
            // fail closed: no verification, no submission
            $this->logger->warning('Turnstile verification failed', ['error' => $e->getMessage()]);
            return false;
        }
    }
}
