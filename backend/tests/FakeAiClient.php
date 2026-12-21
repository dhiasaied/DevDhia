<?php

namespace App\Tests;

use App\Service\Ai\AiClientInterface;
use App\Service\Ai\AiException;

/** Deterministic stand-in for Claude in tests: answers per task and records the calls. */
final class FakeAiClient implements AiClientInterface
{
    /** @var array<array{apiKey: string, model: string, system: array, messages: array, schema: ?array, maxTokens: int}> */
    public array $calls = [];
    public ?AiException $fail = null;
    public int $inputTokens = 1200;
    public int $outputTokens = 300;

    public function complete(string $apiKey, string $model, array $system, array $messages, ?array $schema, int $maxTokens): array
    {
        $this->calls[] = compact('apiKey', 'model', 'system', 'messages', 'schema', 'maxTokens');
        if ($this->fail) {
            throw $this->fail;
        }
        $prompt = (string) end($messages)['content'];
        if ($schema === null) {
            // the public assistant (plain text)
            $text = str_contains(strtolower($prompt), 'homework')
                ? "I can only help with DevDhia's services and your software project."
                : "DevDhia builds web, mobile, desktop and game projects. See [our site](https://evil.example) for more.\n\n## Next step\n[[START_PROJECT]]";
            return ['text' => $text, 'model' => $model, 'input' => $this->inputTokens, 'output' => $this->outputTokens];
        }
        $out = match (true) {
            str_contains($prompt, 'shot-by-shot script') => ['shots' => [
                ['start' => 0, 'end' => 3, 'roomId' => 'overview', 'move' => 'orbit', 'image' => 'Wide shot', 'voice' => 'Press start.', 'onScreen' => 'PRESS **START**'],
                ['start' => 3, 'end' => 8, 'roomId' => 'attic', 'move' => 'dolly', 'image' => 'Unknown room', 'voice' => '…', 'onScreen' => '?'],
                ['start' => 8, 'end' => 12, 'roomId' => 'overview', 'move' => 'pullback', 'image' => 'End', 'voice' => 'Comment DEVDHIA', 'onScreen' => 'COMMENT **DEVDHIA**'],
            ]],
            str_contains($prompt, 'Instagram caption') => ['caption' => 'Caption', 'hashtags' => ['#gamedev', 'webdev']],
            str_contains($prompt, 'project request') => [
                'summary' => 'A mobile booking app.', 'departments' => ['mobile', 'design', 'qa', 'nowhere'],
                'team' => [['departmentId' => 'mobile', 'people' => 99], ['departmentId' => 'design', 'people' => 1], ['departmentId' => 'nowhere', 'people' => 2]],
                'durationWeeks' => 10, 'complexity' => 'medium', 'risks' => ['Payments'], 'questions' => ['iOS and Android?'], 'priority' => 'high',
            ],
            default => ['hooks' => [['hook' => 'Fifty builders. One building. Press start.', 'why' => 'wordplay']]],
        };
        return ['text' => json_encode($out), 'model' => $model, 'input' => $this->inputTokens, 'output' => $this->outputTokens];
    }
}
