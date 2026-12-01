<?php

namespace App\Service;

use App\Entity\Setting;
use Doctrine\ORM\EntityManagerInterface;

final class Settings
{
    public function __construct(
        private EntityManagerInterface $em,
        private Crypto $crypto,
        private string $defaultAiModel,
        private ?string $envAnthropicKey,
    ) {}

    public function get(string $key): ?string
    {
        $s = $this->em->find(Setting::class, $key);
        if (!$s) {
            return null;
        }
        return $s->encrypted ? $this->crypto->decrypt($s->value) : $s->value;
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
    }

    public function remove(string $key): void
    {
        if ($s = $this->em->find(Setting::class, $key)) {
            $this->em->remove($s);
            $this->em->flush();
        }
    }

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
}
