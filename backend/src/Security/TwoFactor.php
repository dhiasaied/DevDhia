<?php

namespace App\Security;

use App\Entity\User;
use App\Service\Crypto;
use OTPHP\TOTP;

/**
 * RFC 6238 time-based one-time passwords (Google Authenticator, Authy, 1Password…).
 * Secrets are encrypted at rest; each code is accepted once (replay protection); 10 single-use backup codes.
 */
final class TwoFactor
{
    public const PERIOD = 30;

    public function __construct(private Crypto $crypto) {}

    public function newSecret(): string
    {
        return TOTP::generate()->getSecret();
    }

    public function provisioningUri(User $user, string $secret): string
    {
        $totp = TOTP::createFromSecret($secret);
        $totp->setLabel($user->getEmail());
        $totp->setIssuer('DevDhia');
        return $totp->getProvisioningUri();
    }

    /** Checks a code against a raw secret, within ±1 period; returns the matched time step or null. */
    public function matchStep(string $secret, string $code, ?int $lastStep = null, ?int $now = null): ?int
    {
        $code = preg_replace('/\s+/', '', $code) ?? '';
        if (!preg_match('/^\d{6}$/', $code)) {
            return null;
        }
        $now ??= time();
        $totp = TOTP::createFromSecret($secret);
        $step = intdiv($now, self::PERIOD);
        foreach ([0, -1, 1] as $offset) {
            $s = $step + $offset;
            if ($lastStep !== null && $s <= $lastStep) {
                continue; // already used: no replay
            }
            if (hash_equals($totp->at($s * self::PERIOD), $code)) {
                return $s;
            }
        }
        return null;
    }

    /** Verifies a login code (TOTP or backup code) and records it as used. */
    public function verifyLogin(User $user, string $code): bool
    {
        if (!$user->totpEnabled || $user->totpSecret === null) {
            return false;
        }
        $step = $this->matchStep($this->crypto->decrypt($user->totpSecret), $code, $user->totpLastStep);
        if ($step !== null) {
            $user->totpLastStep = $step;
            return true;
        }
        $normalized = strtolower(preg_replace('/[^a-z0-9]/i', '', $code) ?? '');
        if (strlen($normalized) === 10 && $user->backupCodes) {
            $hash = hash('sha256', $normalized);
            $remaining = array_values(array_filter($user->backupCodes, fn ($h) => !hash_equals($h, $hash)));
            if (count($remaining) < count($user->backupCodes)) {
                $user->backupCodes = $remaining;
                return true;
            }
        }
        return false;
    }

    /** Enables 2FA after the user proved they scanned the secret; returns the plain backup codes (shown once). */
    public function enable(User $user, string $secret, int $step): array
    {
        $codes = [];
        for ($i = 0; $i < 10; $i++) {
            $raw = strtolower(substr(str_replace(['+', '/', '='], '', base64_encode(random_bytes(12))), 0, 10));
            $codes[] = substr($raw, 0, 5) . '-' . substr($raw, 5);
        }
        $user->totpSecret = $this->crypto->encrypt($secret);
        $user->totpEnabled = true;
        $user->totpLastStep = $step;
        $user->backupCodes = array_map(fn ($c) => hash('sha256', str_replace('-', '', $c)), $codes);
        return $codes;
    }

    public function disable(User $user): void
    {
        $user->totpSecret = null;
        $user->totpEnabled = false;
        $user->totpLastStep = null;
        $user->backupCodes = null;
    }
}
