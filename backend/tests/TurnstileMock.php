<?php

namespace App\Tests;

use Symfony\Component\HttpClient\MockHttpClient;
use Symfony\Component\HttpClient\Response\MockResponse;

/** Replaces Cloudflare in tests: the token "ok-token" passes, anything else fails. */
final class TurnstileMock
{
    public static function client(): MockHttpClient
    {
        return new MockHttpClient(function (string $method, string $url, array $options): MockResponse {
            $body = is_string($options['body'] ?? null) ? $options['body'] : http_build_query($options['body'] ?? []);
            return new MockResponse(json_encode(['success' => str_contains($body, 'response=ok-token')]));
        });
    }
}
