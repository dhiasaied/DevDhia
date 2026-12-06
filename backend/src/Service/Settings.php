<?php

namespace App\Service;

use App\Entity\Setting;
use Doctrine\ORM\EntityManagerInterface;

/**
 * Back-office settings stored in the database (secrets encrypted at rest).
 * Contact details, AI limits and retention are editable by administrators — nothing is hard-coded.
 */
final class Settings
{
    public const CONTACT_KEYS = ['contact_email', 'contact_whatsapp', 'contact_whatsapp_message', 'contact_linkedin'];

    /** @var array<string, ?string> per-request cache */
    private array $cache = [];

    public function __construct(
        private EntityManagerInterface $em,
        private Crypto $crypto,
        private string $defaultAiModel,
        private ?string $envAnthropicKey,
    ) {}

    public function get(string $key): ?string
    {
        if (array_key_exists($key, $this->cache)) {
            return $this->cache[$key];
        }
        $s = $this->em->find(Setting::class, $key);
        return $this->cache[$key] = $s ? ($s->encrypted ? $this->crypto->decrypt($s->value) : $s->value) : null;
    }

    public function set(string $key, string $value, bool $secret = false): void
    {
        $stored = $secret ? $this->crypto->encrypt($value) : $value;
        $s = $this->em->find(Setting::class, $key);
        if ($s) {
            $s->value = $stored;
            $s->encrypted = $secret;
            $s->updatedAt = new \DateTimeImmutable();
        } else {
            $this->em->persist(new Setting($key, $stored, $secret));
        }
        $this->em->flush();
        $this->cache[$key] = $value;
    }

    public function remove(string $key): void
    {
        if ($s = $this->em->find(Setting::class, $key)) {
            $this->em->remove($s);
            $this->em->flush();
        }
        unset($this->cache[$key]);
    }

    /* ---------- AI ---------- */

    /** @return array{key: ?string, source: ?string} stored (encrypted) key wins over the environment variable */
    public function anthropicKey(): array
    {
        if ($k = $this->get('anthropic_api_key')) {
            return ['key' => $k, 'source' => 'settings'];
        }
        if ((string) $this->envAnthropicKey !== '') {
            return ['key' => $this->envAnthropicKey, 'source' => 'env'];
        }
        return ['key' => null, 'source' => null];
    }

    public function aiModel(): string
    {
        return $this->get('ai_model') ?? $this->defaultAiModel;
    }

    /** @return array{dailyBudgetUsd: float, assistantEnabled: bool, assistantDailyMessages: int} */
    public function aiLimits(): array
    {
        return [
            'dailyBudgetUsd' => (float) ($this->get('ai_daily_budget_usd') ?? '5'),
            'assistantEnabled' => ($this->get('assistant_enabled') ?? '1') === '1',
            'assistantDailyMessages' => (int) ($this->get('assistant_daily_messages') ?? '300'),
        ];
    }

    /* ---------- contact ---------- */

    /** @return array{email: string, whatsapp: string, whatsappMessage: string, linkedin: string} */
    public function contact(): array
    {
        return [
            'email' => $this->get('contact_email') ?? '',
            'whatsapp' => $this->get('contact_whatsapp') ?? '',
            'whatsappMessage' => $this->get('contact_whatsapp_message') ?? "Hello DevDhia, I'd like to discuss a project",
            'linkedin' => $this->get('contact_linkedin') ?? '',
        ];
    }

    /** Public, scraper-resistant form: the e-mail address is never sent as one string. */
    public function publicContact(): array
    {
        $c = $this->contact();
        [$user, $domain] = str_contains($c['email'], '@') ? explode('@', $c['email'], 2) : ['', ''];
        $digits = preg_replace('/\D/', '', $c['whatsapp']) ?? '';
        return [
            // reversed parts, reassembled in the browser only after a click on « Show e-mail »
            'email' => $user === '' ? null : ['u' => strrev($user), 'd' => strrev($domain)],
            'whatsapp' => $digits === '' ? null : [
                'display' => self::formatPhone($digits),
                'url' => 'https://wa.me/' . $digits . '?text=' . rawurlencode($c['whatsappMessage']),
            ],
            'linkedin' => $c['linkedin'] !== '' ? $c['linkedin'] : null,
        ];
    }

    /** "21692021578" → "+216 92 021 578" (Tunisian numbers), generic grouping otherwise. */
    public static function formatPhone(string $digits): string
    {
        if (str_starts_with($digits, '216') && strlen($digits) === 11) {
            return sprintf('+216 %s %s %s', substr($digits, 3, 2), substr($digits, 5, 3), substr($digits, 8, 3));
        }
        return '+' . trim(chunk_split($digits, 3, ' '));
    }

    /* ---------- GDPR ---------- */

    public function leadRetentionMonths(): int
    {
        return max(1, (int) ($this->get('lead_retention_months') ?? '24'));
    }
}
