<?php

namespace App\Security;

use App\Entity\User;
use App\Repository\UserRepository;
use App\Service\Audit;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\PasswordHasherFactoryInterface;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Core\Exception\CustomUserMessageAccountStatusException;
use Symfony\Component\Security\Core\Exception\TooManyLoginAttemptsAuthenticationException;
use Symfony\Component\Security\Http\Authentication\AuthenticationFailureHandlerInterface;
use Symfony\Component\Security\Http\Authentication\AuthenticationSuccessHandlerInterface;

/** JSON answers for json_login, account lockout bookkeeping and audit. */
final class JsonAuthHandler implements AuthenticationSuccessHandlerInterface, AuthenticationFailureHandlerInterface
{
    public function __construct(
        private EntityManagerInterface $em,
        private UserRepository $users,
        private Audit $audit,
        private PasswordHasherFactoryInterface $hashers,
    ) {}

    public function onAuthenticationSuccess(Request $request, TokenInterface $token): Response
    {
        /** @var User $user */
        $user = $token->getUser();
        $user->recordSuccess();
        $this->em->flush();
        $this->audit->log('auth.login', $user->getEmail());
        return new JsonResponse(['user' => self::session($user)]);
    }

    public function onAuthenticationFailure(Request $request, AuthenticationException $exception): Response
    {
        $email = mb_strtolower(trim((string) (json_decode($request->getContent(), true)['email'] ?? '')));
        if ($exception instanceof TooManyLoginAttemptsAuthenticationException) {
            $this->audit->log('auth.login_throttled', $email, ['email' => $email], $email ?: null);
            return self::error(429, 'rate_limited', 'Too many attempts, please try again in a minute.');
        }
        if ($exception instanceof TwoFactorException) {
            $user = $this->users->findOneBy(['email' => $email]);
            if ($exception->reason === 'otp_invalid' && $user) {
                $user->recordFailure(UserChecker::MAX_FAILS, UserChecker::LOCK_MINUTES); // brute force on the code locks the account too
                $this->em->flush();
                $this->audit->log('auth.otp_failed', $email, ['email' => $email], $email);
            }
            return self::error(401, $exception->reason, $exception->getMessageKey());
        }
        if ($exception instanceof CustomUserMessageAccountStatusException && $exception->getCode() === 423) {
            $this->audit->log('auth.login_locked', $email, ['email' => $email], $email ?: null);
            return self::error(423, 'locked', $exception->getMessageKey());
        }
        $user = $email !== '' ? $this->users->findOneBy(['email' => $email]) : null;
        if ($user && !$user->isDisabled()) {
            $user->recordFailure(UserChecker::MAX_FAILS, UserChecker::LOCK_MINUTES);
            $this->em->flush();
        } elseif (!$user) {
            // spend the same time as a real check: no user enumeration by timing
            $this->hashers->getPasswordHasher(User::class)->hash('timing-equaliser');
        }
        $this->audit->log('auth.login_failed', $email, ['email' => $email, 'reason' => $user ? ($user->isDisabled() ? 'disabled' : 'bad_password') : 'unknown_email'], $email ?: null);
        return self::error(401, 'unauthorized', 'Incorrect email or password');
    }

    public static function session(User $u): array
    {
        return ['id' => $u->getId(), 'email' => $u->getEmail(), 'name' => $u->getName(), 'role' => $u->getRole(), 'twoFactor' => $u->totpEnabled];
    }

    public static function error(int $status, string $code, string $message, mixed $details = null): JsonResponse
    {
        return new JsonResponse(['error' => array_filter(['code' => $code, 'message' => $message, 'details' => $details], fn ($v) => $v !== null)], $status);
    }
}
