<?php

namespace App\Tests;

use App\Service\Ai\AiClientInterface;

/** Deterministic stand-in for Claude in tests: answers per task and records the calls. */
final class FakeAiClient implements AiClientInterface
{
    /** @var array<array{apiKey: string, model: string, system: array, prompt: string, schema: array}> */
    public array $calls = [];

    public function complete(string $apiKey, string $model, array $system, string $prompt, array $schema): array
    {
        $this->calls[] = compact('apiKey', 'model', 'system', 'prompt', 'schema');
        $out = match (true) {
            str_contains($prompt, 'script plan par plan') => ['shots' => [
                ['start' => 0, 'end' => 3, 'roomId' => 'overview', 'move' => 'orbit', 'image' => 'Plan large', 'voice' => "Ce n'est pas un jeu.", 'onScreen' => 'PAS UN **JEU**'],
                ['start' => 3, 'end' => 8, 'roomId' => 'attic', 'move' => 'dolly', 'image' => 'Salle inconnue', 'voice' => '…', 'onScreen' => '?'],
                ['start' => 8, 'end' => 12, 'roomId' => 'overview', 'move' => 'pullback', 'image' => 'Fin', 'voice' => 'Commente DEVDHIA', 'onScreen' => 'COMMENTE **DEVDHIA**'],
            ]],
            str_contains($prompt, 'légende Instagram') => ['caption' => 'Légende', 'hashtags' => ['#gamedev', 'webdev']],
            str_contains($prompt, 'demande de projet') => [
                'summary' => 'Application mobile de réservation.', 'departments' => ['mobile', 'design', 'qa', 'nowhere'],
                'team' => [['departmentId' => 'mobile', 'people' => 99], ['departmentId' => 'design', 'people' => 1], ['departmentId' => 'nowhere', 'people' => 2]],
                'durationWeeks' => 10, 'complexity' => 'moyenne', 'risks' => ['Paiement'], 'questions' => ['iOS et Android ?'], 'priority' => 'haute',
            ],
            default => ['hooks' => [['hook' => "Ce n'est pas un jeu vidéo.", 'why' => 'contradiction']]],
        };
        return ['text' => json_encode($out), 'model' => 'claude-opus-5-5', 'input' => 1200, 'output' => 300];
    }
}
