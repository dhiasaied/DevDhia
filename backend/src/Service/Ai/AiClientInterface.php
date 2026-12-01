<?php

namespace App\Service\Ai;

/** Narrow transport so tests can swap in a fake without network access. */
interface AiClientInterface
{
    /**
     * @param array<array{text: string, cache: bool}> $system
     * @param array<string, mixed>                    $schema JSON schema of the expected answer
     *
     * @return array{text: string, model: string, input: int, output: int}
     */
    public function complete(string $apiKey, string $model, array $system, string $prompt, array $schema): array;
}
