<?php

namespace App\Controller;

use App\Dto\PasswordChangeInput;
use App\Entity\User;
use App\Security\JsonAuthHandler;
use App\Service\Audit;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Routing\Attribute\Route;

final class AuthController extends AbstractController
{
    /** Handled by the json_login authenticator; reached only when the body is not JSON. */
    #[Route('/api/auth/login', name: 'api_login', methods: ['POST'])]
    public function login(): JsonResponse
    {
        return JsonAuthHandler::error(400, 'bad_request', 'Corps JSON { email, password } attendu');
    }

    /** Handled by the firewall logout listener (LogoutSubscriber answers JSON). */
    #[Route('/api/auth/logout', name: 'api_logout', methods: ['POST'])]
    public function logout(): never
    {
        throw new \LogicException('Intercepted by the firewall.');
    }

    /** Public: the current session user, or null (no 401 noise for anonymous visitors). */
    #[Route('/api/auth/session', methods: ['GET'])]
    public function session(): JsonResponse
    {
        $u = $this->getUser();
        return $this->json(['user' => $u instanceof User ? JsonAuthHandler::session($u) : null]);
    }

    #[Route('/api/auth/me', methods: ['GET'])]
    public function me(): JsonResponse
    {
        /** @var User $u */
        $u = $this->getUser();
        return $this->json(['user' => JsonAuthHandler::session($u)]);
    }

    #[Route('/api/auth/password', methods: ['POST'])]
    public function changePassword(
        #[MapRequestPayload] PasswordChangeInput $in,
        UserPasswordHasherInterface $hasher,
        EntityManagerInterface $em,
        Security $security,
        Audit $audit,
    ): JsonResponse {
        /** @var User $session */
        $session = $this->getUser();
        $user = $em->find(User::class, $session->getId());
        if (!$hasher->isPasswordValid($user, $in->current)) {
            return JsonAuthHandler::error(400, 'bad_password', 'Mot de passe actuel incorrect', [['path' => 'current', 'message' => 'incorrect']]);
        }
        $user->setPassword($hasher->hashPassword($user, $in->next)); // bumps sessionVersion: other sessions end
        $em->flush();
        $security->login($user, 'json_login', 'main'); // keep this session, with a new id
        $audit->log('auth.password_changed', $user->getEmail());
        return $this->json(['ok' => true]);
    }
}
