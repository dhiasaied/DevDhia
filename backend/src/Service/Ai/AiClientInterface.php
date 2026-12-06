<?php

namespace App\Service\Ai;

/** Narrow transport so tests can swap in a fake without network access. */
interface AiClientInterface
{
    /**
     * @param array<array{text: string, cache: bool}>          $system
     * @param array<array{role: string, content: string}>      $messages
     * @param array<string, mixed>|null                        $schema JSON schema of a structured answer, or null for plain text
     *
     * @return array{text: string, model: string, input: int, output: int}
     */
    public function complete(string $apiKey, string $model, array $system, array $messages, ?array $schema, int $maxTokens): array;
}
