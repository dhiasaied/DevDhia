<?php

namespace App\Controller;

use App\Dto\ForgotPasswordInput;
use App\Dto\PasswordChangeInput;
use App\Dto\ResetPasswordInput;
use App\Dto\TwoFactorCodeInput;
use App\Entity\User;
use App\Repository\UserRepository;
use App\Security\JsonAuthHandler;
use App\Security\TwoFactor;
use App\Service\Audit;
use App\Service\Emails;
use App\Service\Turnstile;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/auth')]
final class AuthController extends AbstractController
{
    public function __construct(private EntityManagerInterface $em, private Audit $audit) {}

    /** Handled by the json_login authenticator; reached only when the body is not JSON. */
    #[Route('/login', name: 'api_login', methods: ['POST'])]
    public function login(): JsonResponse
    {
        return JsonAuthHandler::error(400, 'bad_request', 'A JSON body { email, password } is expected');
    }

    /** Handled by the firewall logout listener (LogoutSubscriber answers JSON). */
    #[Route('/logout', name: 'api_logout', methods: ['POST'])]
    public function logout(): never
    {
        throw new \LogicException('Intercepted by the firewall.');
    }

    /** Public: the current session user, or null (no 401 noise for anonymous visitors). */
    #[Route('/session', methods: ['GET'])]
    public function session(): JsonResponse
    {
        $u = $this->getUser();
        return $this->json(['user' => $u instanceof User ? JsonAuthHandler::session($u) : null]);
    }

    #[Route('/me', methods: ['GET'])]
    public function me(): JsonResponse
    {
        /** @var User $u */
        $u = $this->getUser();
        return $this->json(['user' => JsonAuthHandler::session($u)]);
    }

    #[Route('/password', methods: ['POST'])]
    public function changePassword(#[MapRequestPayload] PasswordChangeInput $in, UserPasswordHasherInterface $hasher, Security $security): JsonResponse
    {
        $user = $this->currentUser();
        if (!$hasher->isPasswordValid($user, $in->current)) {
            return JsonAuthHandler::error(400, 'bad_password', 'Current password is incorrect', [['path' => 'current', 'message' => 'Incorrect password.']]);
        }
        $user->setPassword($hasher->hashPassword($user, $in->next)); // bumps sessionVersion: other sessions end
        $this->em->flush();
        $security->login($user, 'json_login', 'main');                 // keep this session, with a new id
        $this->audit->log('auth.password_changed', $user->getEmail());
        return $this->json(['ok' => true]);
    }

    /* ---------------- password reset by e-mail ---------------- */

    /**
     * Always answers the same way whether or not the account exists (no user enumeration).
     * The token is 32 random bytes, stored as SHA-256, valid 60 minutes, single use.
     */
    #[Route('/forgot-password', methods: ['POST'])]
    public function forgotPassword(Request $request, #[MapRequestPayload] ForgotPasswordInput $in, UserRepository $users, Emails $emails, Turnstile $turnstile, RateLimiterFactory $passwordResetLimiter): JsonResponse
    {
        $email = mb_strtolower(trim($in->email));
        $ip = $request->getClientIp() ?? 'unknown';
        if (!$passwordResetLimiter->create($ip)->consume()->isAccepted() || !$passwordResetLimiter->create('e:' . $email)->consume()->isAccepted()) {
            return JsonAuthHandler::error(429, 'rate_limited', 'Too many reset requests. Please try again later.');
        }
        if (!$turnstile->verify($in->captcha, $ip)) {
            return JsonAuthHandler::error(400, 'captcha_failed', 'Please complete the security check and try again.');
        }
        $user = $users->findOneBy(['email' => $email]);
        if ($user && !$user->isDisabled()) {
            $token = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
            $user->resetTokenHash = hash('sha256', $token);
            $user->resetExpiresAt = new \DateTimeImmutable('+60 minutes');
            $this->em->flush();
            $emails->passwordReset($user, $token);
            $this->audit->log('auth.reset_requested', $email, [], $email);
        }
        return $this->json(['ok' => true, 'message' => 'If an account exists for this address, a reset link is on its way.']);
    }

    #[Route('/reset-password', methods: ['POST'])]
    public function resetPassword(#[MapRequestPayload] ResetPasswordInput $in, UserRepository $users, UserPasswordHasherInterface $hasher): JsonResponse
    {
        $user = $users->findOneBy(['resetTokenHash' => hash('sha256', $in->token)]);
        if (!$user || !$user->resetExpiresAt || $user->resetExpiresAt < new \DateTimeImmutable() || $user->isDisabled()) {
            return JsonAuthHandler::error(400, 'invalid_token', 'This reset link is invalid or has expired. Please ask for a new one.');
        }
        $user->setPassword($hasher->hashPassword($user, $in->password)); // ends every existing session
        $user->resetTokenHash = null;
        $user->resetExpiresAt = null;
        $user->unlock();
        $this->em->flush();
        $this->audit->log('auth.password_reset', $user->getEmail(), [], $user->getEmail());
        return $this->json(['ok' => true]);
    }

    /* ---------------- two-factor authentication (TOTP) ---------------- */

    #[Route('/2fa', methods: ['GET'])]
    public function twoFactorStatus(): JsonResponse
    {
        $u = $this->currentUser();
        return $this->json(['enabled' => $u->totpEnabled, 'required' => $u->getRole() === 'admin', 'backupCodesLeft' => count($u->backupCodes ?? [])]);
    }

    /** Starts enrolment: a new secret kept in the session until the user proves they scanned it. */
    #[Route('/2fa/setup', methods: ['POST'])]
    public function twoFactorSetup(Request $request, TwoFactor $twoFactor): JsonResponse
    {
        $u = $this->currentUser();
        if ($u->totpEnabled) {
            return JsonAuthHandler::error(409, 'conflict', 'Two-factor authentication is already enabled.');
        }
        $secret = $twoFactor->newSecret();
        $request->getSession()->set('totp_pending', $secret);
        // the QR code is drawn in the browser from this URI: the secret is never sent to a third party
        return $this->json(['secret' => $secret, 'uri' => $twoFactor->provisioningUri($u, $secret)]);
    }

    #[Route('/2fa/enable', methods: ['POST'])]
    public function twoFactorEnable(Request $request, #[MapRequestPayload] TwoFactorCodeInput $in, TwoFactor $twoFactor): JsonResponse
    {
        $u = $this->currentUser();
        $secret = $request->getSession()->get('totp_pending');
        if (!is_string($secret)) {
            return JsonAuthHandler::error(400, 'bad_request', 'Start the setup again.');
        }
        $step = $twoFactor->matchStep($secret, $in->code);
        if ($step === null) {
            return JsonAuthHandler::error(400, 'otp_invalid', 'Invalid code. Check the time on your phone and try again.', [['path' => 'code', 'message' => 'Invalid code.']]);
        }
        $codes = $twoFactor->enable($u, $secret, $step);
        $this->em->flush();
        $request->getSession()->remove('totp_pending');
        $this->audit->log('auth.2fa_enabled', $u->getEmail());
        return $this->json(['enabled' => true, 'backupCodes' => $codes]);
    }

    #[Route('/2fa/disable', methods: ['POST'])]
    public function twoFactorDisable(#[MapRequestPayload] TwoFactorCodeInput $in, TwoFactor $twoFactor, UserPasswordHasherInterface $hasher): JsonResponse
    {
        $u = $this->currentUser();
        if (!$u->totpEnabled) {
            return $this->json(['enabled' => false]);
        }
        if (!$hasher->isPasswordValid($u, $in->password) || !$twoFactor->verifyLogin($u, $in->code)) {
            return JsonAuthHandler::error(400, 'otp_invalid', 'Password or code is incorrect.');
        }
        $twoFactor->disable($u);
        $this->em->flush();
        $this->audit->log('auth.2fa_disabled', $u->getEmail());
        return $this->json(['enabled' => false]);
    }

    private function currentUser(): User
    {
        /** @var User $session */
        $session = $this->getUser();
        return $this->em->find(User::class, $session->getId());
    }
}
