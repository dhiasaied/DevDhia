<?php

namespace App\Service;

/** Authenticated encryption of secrets at rest (libsodium XSalsa20-Poly1305). */
final class Crypto
{
    private string $key;

    public function __construct(string $encryptionKey)
    {
        $key = base64_decode($encryptionKey, true);
        if ($key === false || strlen($key) !== SODIUM_CRYPTO_SECRETBOX_KEYBYTES) {
            throw new \RuntimeException('APP_ENCRYPTION_KEY must be 32 random bytes, base64-encoded.');
        }
        $this->key = $key;
    }

    public function encrypt(string $plain): string
    {
        $nonce = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
        return base64_encode($nonce . sodium_crypto_secretbox($plain, $nonce, $this->key));
    }

    public function decrypt(string $payload): string
    {
        $raw = base64_decode($payload, true);
        if ($raw === false || strlen($raw) < SODIUM_CRYPTO_SECRETBOX_NONCEBYTES + SODIUM_CRYPTO_SECRETBOX_MACBYTES) {
            throw new \RuntimeException('Invalid encrypted payload');
        }
        $plain = sodium_crypto_secretbox_open(substr($raw, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES), substr($raw, 0, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES), $this->key);
        if ($plain === false) {
            throw new \RuntimeException('Tampered or undecryptable payload');
        }
        return $plain;
    }

    public static function mask(string $secret): string
    {
        return strlen($secret) <= 8 ? '••••' : '••••' . substr($secret, -4);
    }
}
