<?php

namespace App\Service\Ai;

use Anthropic\Client;
use Anthropic\Core\Exceptions\APIConnectionException;
use Anthropic\Core\Exceptions\APIException;
use Anthropic\Core\Exceptions\APITimeoutException;
use Anthropic\Core\Exceptions\AuthenticationException;
use Anthropic\Core\Exceptions\BadRequestException;
use Anthropic\Core\Exceptions\OverloadedException;
use Anthropic\Core\Exceptions\PermissionDeniedException;
use Anthropic\Core\Exceptions\RateLimitException;
use Anthropic\RequestOptions;
use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpClient\HttpClient;
use Symfony\Component\HttpClient\Psr18Client;

/**
 * Claude through the official Anthropic PHP SDK: structured JSON or plain-text output, server-side refusal
 * fallback, cached context, enforced timeouts, automatic retries with back-off, and a log line per call.
 */
final class AnthropicAiClient implements AiClientInterface
{
    public function __construct(
        #[Autowire(service: 'monolog.logger.ai')] private LoggerInterface $logger,
        #[Autowire('%env(int:AI_TIMEOUT_SECONDS)%')] private int $timeoutSeconds = 60,
    ) {}

    public function complete(string $apiKey, string $model, array $system, array $messages, ?array $schema, int $maxTokens): array
    {
        // the PSR-18 transport enforces the timeout; the SDK retries 408/409/429/5xx and connection errors (2×, exponential back-off)
        $transport = new Psr18Client(HttpClient::create(['timeout' => 20, 'max_duration' => $this->timeoutSeconds]));
        $client = new Client(apiKey: $apiKey, requestOptions: RequestOptions::with(timeout: (float) $this->timeoutSeconds, maxRetries: 2, transporter: $transport));
        $started = microtime(true);
        $outputConfig = ['effort' => 'medium'] + ($schema ? ['format' => ['type' => 'json_schema', 'schema' => $schema]] : []);
        try {
            $res = $client->beta->messages->create(
                model: $model,
                maxTokens: $maxTokens,
                // a policy decline is re-run server-side on a suitable model
                betas: ['server-side-fallback-2026-07-01'],
                fallbacks: 'default',
                outputConfig: $outputConfig,
                system: array_map(
                    fn (array $b) => ['type' => 'text', 'text' => $b['text']] + ($b['cache'] ? ['cacheControl' => ['type' => 'ephemeral']] : []),
                    $system,
                ),
                messages: $messages,
            );
        } catch (\Throwable $e) {
            $mapped = self::map($e);
            $this->logger->warning('Claude call failed', ['model' => $model, 'code' => $mapped->errorCode, 'ms' => (int) ((microtime(true) - $started) * 1000), 'error' => $e->getMessage()]);
            throw $mapped;
        }

        $this->logger->info('Claude call', [
            'model' => $res->model, 'stop' => $res->stopReason, 'input' => $res->usage->inputTokens, 'output' => $res->usage->outputTokens,
            'ms' => (int) ((microtime(true) - $started) * 1000),
        ]);
        if ($res->stopReason === 'refusal') {
            throw new AiException(422, 'ai_refused', 'The AI declined this request. Please rephrase it.');
        }
        if ($res->stopReason === 'max_tokens') {
            throw new AiException(502, 'ai_truncated', 'The AI answer was cut short. Please try again.');
        }
        $text = '';
        foreach ($res->content as $block) {
            if ($block->type === 'text') {
                $text .= $block->text;
            }
        }
        return ['text' => $text, 'model' => $res->model, 'input' => $res->usage->inputTokens, 'output' => $res->usage->outputTokens];
    }

    private static function map(\Throwable $e): AiException
    {
        return match (true) {
            $e instanceof AiException => $e,
            $e instanceof AuthenticationException, $e instanceof PermissionDeniedException
                => new AiException(502, 'ai_auth', 'The Anthropic API key was rejected. Check it in AI settings.'),
            $e instanceof RateLimitException => new AiException(429, 'ai_rate_limited', 'The AI provider is rate-limiting us. Please try again shortly.'),
            $e instanceof OverloadedException => new AiException(503, 'ai_overloaded', 'The AI provider is overloaded. Please try again shortly.'),
            $e instanceof APITimeoutException => new AiException(504, 'ai_timeout', 'The AI took too long to answer. Please try again.'),
            $e instanceof BadRequestException => new AiException(502, 'ai_bad_request', 'The AI request was rejected: ' . $e->getMessage()),
            $e instanceof APIConnectionException => new AiException(502, 'ai_unreachable', 'The AI service is unreachable.'),
            $e instanceof APIException => new AiException(502, 'ai_error', 'The AI service returned an error.'),
            default => new AiException(502, 'ai_error', 'The AI service returned an error.'),
        };
    }
}
