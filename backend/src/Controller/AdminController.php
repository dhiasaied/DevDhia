<?php

namespace App\Controller;

use App\Dto\PasswordPolicy;
use App\Dto\SettingsInput;
use App\Dto\UserCreateInput;
use App\Dto\UserUpdateInput;
use App\Entity\AuditLog;
use App\Entity\User;
use App\Repository\UserRepository;
use App\Security\JsonAuthHandler;
use App\Service\Audit;
use App\Service\Crypto;
use App\Service\Settings;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;
use Symfony\Component\Validator\Validator\ValidatorInterface;

/** Users & roles, AI settings, audit log — administrators only. */
#[Route('/api')]
#[IsGranted('ROLE_ADMIN')]
final class AdminController extends AbstractController
{
    public function __construct(private EntityManagerInterface $em, private UserRepository $users, private Audit $audit) {}

    #[Route('/users', methods: ['GET'])]
    public function users(): JsonResponse
    {
        return $this->json(array_map(fn (User $u) => $u->toArray(), $this->users->findBy([], ['id' => 'ASC'])));
    }

    #[Route('/users', methods: ['POST'])]
    public function createUser(#[MapRequestPayload] UserCreateInput $in, UserPasswordHasherInterface $hasher): JsonResponse
    {
        if ($this->users->findOneBy(['email' => mb_strtolower(trim($in->email))])) {
            return JsonAuthHandler::error(409, 'conflict', 'Un compte existe déjà avec cet email');
        }
        $u = new User($in->email, trim($in->name), $in->role);
        $u->setPassword($hasher->hashPassword($u, $in->password));
        $this->em->persist($u);
        $this->em->flush();
        $this->audit->log('user.create', $u->getEmail(), ['role' => $u->getRole()]);
        return $this->json($u->toArray(), 201);
    }

    #[Route('/users/{id}', methods: ['PUT'], requirements: ['id' => '\d{1,9}'])]
    public function updateUser(int $id, #[MapRequestPayload] UserUpdateInput $in, UserPasswordHasherInterface $hasher, ValidatorInterface $validator): JsonResponse
    {
        $u = $this->users->find($id) ?? throw $this->createNotFoundException('Utilisateur introuvable');
        /** @var User $me */
        $me = $this->getUser();
        if ($id === $me->getId() && ($in->role !== 'admin' || $in->disabled)) {
            return JsonAuthHandler::error(400, 'self_lockout', 'Vous ne pouvez pas retirer votre propre accès administrateur');
        }
        if ($u->getRole() === 'admin' && ($in->role !== 'admin' || $in->disabled) && $this->users->countActiveAdmins($id) === 0) {
            return JsonAuthHandler::error(400, 'last_admin', 'Il doit rester au moins un administrateur actif');
        }
        if ($in->password !== '') {
            $violations = $validator->validate($in->password, new PasswordPolicy());
            if (count($violations)) {
                return JsonAuthHandler::error(400, 'validation_error', 'Données invalides', [['path' => 'password', 'message' => (string) $violations[0]->getMessage()]]);
            }
            $u->setPassword($hasher->hashPassword($u, $in->password)); // ends the user's sessions
            $u->unlock();
        }
        $u->setName(trim($in->name));
        $u->setRole($in->role);
        $u->setDisabled($in->disabled);
        $this->em->flush();
        $this->audit->log('user.update', $u->getEmail(), ['role' => $in->role, 'disabled' => $in->disabled, 'passwordReset' => $in->password !== '']);
        return $this->json($u->toArray());
    }

    #[Route('/users/{id}/unlock', methods: ['POST'], requirements: ['id' => '\d{1,9}'])]
    public function unlock(int $id): JsonResponse
    {
        $u = $this->users->find($id) ?? throw $this->createNotFoundException('Utilisateur introuvable');
        $u->unlock();
        $this->em->flush();
        $this->audit->log('user.unlock', $u->getEmail());
        return $this->json($u->toArray());
    }

    #[Route('/settings', methods: ['GET'])]
    public function settings(Settings $settings): JsonResponse
    {
        return $this->json($this->settingsView($settings));
    }

    #[Route('/settings', methods: ['PUT'])]
    public function updateSettings(#[MapRequestPayload] SettingsInput $in, Settings $settings): JsonResponse
    {
        if ($in->clearApiKey) {
            $settings->remove('anthropic_api_key');
        } elseif ($in->anthropicApiKey !== '') {
            $settings->set('anthropic_api_key', $in->anthropicApiKey, true);
        }
        $settings->set('ai_model', $in->aiModel);
        $this->audit->log('settings.update', 'ai', ['model' => $in->aiModel, 'keyChanged' => $in->anthropicApiKey !== '', 'keyCleared' => $in->clearApiKey]);
        return $this->json($this->settingsView($settings));
    }

    private function settingsView(Settings $settings): array
    {
        $k = $settings->anthropicKey();
        return ['anthropicKey' => $k['key'] ? Crypto::mask($k['key']) : null, 'keySource' => $k['source'], 'aiModel' => $settings->aiModel()];
    }

    #[Route('/audit', methods: ['GET'])]
    public function audit(Request $request): JsonResponse
    {
        $limit = max(1, min(200, (int) $request->query->get('limit', 50)));
        $offset = max(0, (int) $request->query->get('offset', 0));
        $repo = $this->em->getRepository(AuditLog::class);
        return $this->json([
            'total' => $repo->count([]),
            'items' => array_map(fn (AuditLog $a) => $a->toArray(), $repo->findBy([], ['at' => 'DESC', 'id' => 'DESC'], $limit, $offset)),
        ]);
    }
}
