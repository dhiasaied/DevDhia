<?php

namespace App\Service;

/** Static editorial content shipped with the app (alert gags, hook bank) from data/devdhia.json. */
final class SiteData
{
    private ?array $data = null;

    public function __construct(private string $dataFile) {}

    /** @return array<array{title: string, body: string}> */
    public function alerts(): array
    {
        return $this->load()['alerts'] ?? [];
    }

    /** @return string[] */
    public function hookBank(): array
    {
        return $this->load()['hookBank'] ?? [];
    }

    public function all(): array
    {
        return $this->load();
    }

    private function load(): array
    {
        return $this->data ??= json_decode((string) file_get_contents($this->dataFile), true, 512, JSON_THROW_ON_ERROR);
    }
}
