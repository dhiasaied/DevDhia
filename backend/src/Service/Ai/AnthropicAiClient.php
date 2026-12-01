<?php

namespace App\Service\Ai;

use Anthropic\Client;
use Anthropic\Core\Exceptions\APIConnectionException;
use Anthropic\Core\Exceptions\APIException;
use Anthropic\Core\Exceptions\AuthenticationException;
use Anthropic\Core\Exceptions\BadRequestException;
use Anthropic\Core\Exceptions\RateLimitException;

/** Claude through the official Anthropic PHP SDK: structured JSON output, refusal fallback, cached context. */
final class AnthropicAiClient implements AiClientInterface
{
    public function complete(string $apiKey, string $model, array $system, string $prompt, array $schema): array
    {
        $client = new Client(apiKey: $apiKey);
        try {
            $res = $client->beta->messages->create(
                model: $model,
                maxTokens: 16000,
                // a policy decline is re-run server-side on a suitable model
                betas: ['server-side-fallback-2026-07-01'],
                fallbacks: 'default',
                outputConfig: ['effort' => 'medium', 'format' => ['type' => 'json_schema', 'schema' => $schema]],
                system: array_map(
                    fn (array $b) => ['type' => 'text', 'text' => $b['text']] + ($b['cache'] ? ['cacheControl' => ['type' => 'ephemeral']] : []),
                    $system,
                ),
                messages: [['role' => 'user', 'content' => $prompt]],
            );
        } catch (AuthenticationException) {
            throw new AiException(502, 'ai_auth', 'Clé API Anthropic refusée. Vérifiez-la dans Paramètres IA.');
        } catch (RateLimitException) {
            throw new AiException(429, 'ai_rate_limited', 'Limite de requêtes IA atteinte, réessayez dans un instant.');
        } catch (BadRequestException $e) {
            throw new AiException(502, 'ai_bad_request', 'Requête IA rejetée : ' . $e->getMessage());
        } catch (APIConnectionException) {
            throw new AiException(502, 'ai_unreachable', 'Service IA injoignable.');
        } catch (APIException) {
            throw new AiException(502, 'ai_error', 'Erreur du service IA.');
        }

        if ($res->stopReason === 'refusal') {
            throw new AiException(422, 'ai_refused', "L'IA a refusé cette demande. Reformulez les consignes.");
        }
        if ($res->stopReason === 'max_tokens') {
            throw new AiException(502, 'ai_truncated', 'Réponse IA tronquée, réessayez.');
        }
        $text = '';
        foreach ($res->content as $block) {
            if ($block->type === 'text') {
                $text .= $block->text;
            }
        }
        return ['text' => $text, 'model' => $res->model, 'input' => $res->usage->inputTokens, 'output' => $res->usage->outputTokens];
    }
}
