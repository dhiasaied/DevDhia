<?php

namespace App\Controller;

use App\Dto\DepartmentInput;
use App\Dto\EmployeeInput;
use App\Dto\EpisodeInput;
use App\Dto\ScreenInput;
use App\Dto\ShotsInput;
use App\Entity\Department;
use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Lead;
use App\Entity\Room;
use App\Security\JsonAuthHandler;
use App\Service\Audit;
use App\Service\ShotRules;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/** Back-office content: team, departments, room screens and the episode series. Reads: viewer; writes: editor. */
#[Route('/api')]
final class StudioController extends AbstractController
{
    public const HOOK_BANK = [
        "Ce n'est pas un jeu vidéo. C'est ma boîte de dev.",
        "50 employés, et je peux tous les voir travailler d'ici.",
        'Mes développeurs ont un meilleur bureau que moi.',
        'Voici où on fabrique ton app, pièce par pièce.',
        'Combien de personnes faut-il pour faire un jeu vidéo ? Sept.',
        "J'ai mis toute ma boîte dans un seul écran.",
    ];

    public function __construct(private EntityManagerInterface $em, private Audit $audit) {}

    #[Route('/dashboard', methods: ['GET'])]
    public function dashboard(): JsonResponse
    {
        $conn = $this->em->getConnection();
        $depts = $conn->fetchAllAssociative('SELECT d.id, d.name, d.color, d.target, COUNT(e.id) AS actual FROM department d LEFT JOIN employee e ON e.department_id = d.id GROUP BY d.id, d.name, d.color, d.target, d.sort ORDER BY d.sort');
        $depts = array_map(fn ($d) => ['id' => $d['id'], 'name' => $d['name'], 'color' => $d['color'], 'target' => (int) $d['target'], 'actual' => (int) $d['actual']], $depts);
        $count = fn (string $sql) => array_map('intval', $conn->fetchAllKeyValue($sql));
        $upcoming = $this->em->createQuery("SELECT e FROM App\Entity\Episode e WHERE e.status <> 'published' AND e.publishDate IS NOT NULL ORDER BY e.publishDate ASC")->setMaxResults(3)->getResult();
        return $this->json([
            'headcount' => ['total' => array_sum(array_column($depts, 'actual')), 'target' => array_sum(array_column($depts, 'target'))],
            'departments' => $depts,
            'episodes' => $count('SELECT status, COUNT(*) FROM episode GROUP BY status'),
            'statuses' => $count('SELECT status, COUNT(*) FROM employee GROUP BY status'),
            'leads' => $count('SELECT status, COUNT(*) FROM project_lead GROUP BY status'),
            'upcoming' => array_map(fn (Episode $e) => $e->toArray(), $upcoming),
            'hooks' => self::HOOK_BANK,
        ]);
    }

    /* ---------- departments ---------- */

    #[Route('/departments', methods: ['GET'])]
    public function departments(): JsonResponse
    {
        return $this->json(array_map(fn (Department $d) => $d->toArray(), $this->em->getRepository(Department::class)->findBy([], ['sort' => 'ASC'])));
    }

    #[Route('/departments/{id}', methods: ['PUT'], requirements: ['id' => '[a-z0-9-]{2,40}'])]
    #[IsGranted('ROLE_EDITOR')]
    public function updateDepartment(string $id, #[MapRequestPayload] DepartmentInput $in): JsonResponse
    {
        $d = $this->em->find(Department::class, $id) ?? throw $this->createNotFoundException('Département introuvable');
        [$d->name, $d->color, $d->target, $d->description] = [trim($in->name), $in->color, $in->target, trim($in->description)];
        $this->em->flush();
        $this->audit->log('department.update', $id, (array) $in);
        return $this->json($d->toArray());
    }

    /* ---------- employees ---------- */

    #[Route('/employees', methods: ['GET'])]
    public function employees(Request $request): JsonResponse
    {
        $dept = (string) $request->query->get('departmentId', '');
        $criteria = $dept !== '' && preg_match('/^[a-z0-9-]{2,40}$/', $dept) ? ['department' => $dept] : [];
        return $this->json(array_map(fn (Employee $e) => $e->toArray(), $this->em->getRepository(Employee::class)->findBy($criteria, ['id' => 'ASC'])));
    }

    #[Route('/employees', methods: ['POST'])]
    #[IsGranted('ROLE_EDITOR')]
    public function createEmployee(#[MapRequestPayload] EmployeeInput $in): JsonResponse
    {
        $e = new Employee(trim($in->firstName), trim($in->role), $this->department($in->departmentId), trim($in->team), $in->status, trim($in->statusText));
        $this->em->persist($e);
        $this->em->flush();
        $this->audit->log('employee.create', (string) $e->getId(), (array) $in);
        return $this->json($e->toArray(), 201);
    }

    #[Route('/employees/{id}', methods: ['PUT'], requirements: ['id' => '\d{1,9}'])]
    #[IsGranted('ROLE_EDITOR')]
    public function updateEmployee(int $id, #[MapRequestPayload] EmployeeInput $in): JsonResponse
    {
        $e = $this->em->find(Employee::class, $id) ?? throw $this->createNotFoundException('Employé introuvable');
        $e->firstName = trim($in->firstName);
        $e->role = trim($in->role);
        $e->department = $this->department($in->departmentId);
        $e->team = trim($in->team);
        $e->status = $in->status;
        $e->statusText = trim($in->statusText);
        $e->touch();
        $this->em->flush();
        $this->audit->log('employee.update', (string) $id, (array) $in);
        return $this->json($e->toArray());
    }

    #[Route('/employees/{id}', methods: ['DELETE'], requirements: ['id' => '\d{1,9}'])]
    #[IsGranted('ROLE_EDITOR')]
    public function deleteEmployee(int $id): Response
    {
        $e = $this->em->find(Employee::class, $id) ?? throw $this->createNotFoundException('Employé introuvable');
        $this->em->remove($e);
        $this->em->flush();
        $this->audit->log('employee.delete', (string) $id);
        return new Response(null, 204);
    }

    private function department(string $id): Department
    {
        return $this->em->find(Department::class, $id)
            ?? throw new \Symfony\Component\HttpKernel\Exception\BadRequestHttpException('Département inconnu');
    }

    /* ---------- rooms & screens ---------- */

    #[Route('/rooms', methods: ['GET'])]
    public function rooms(): JsonResponse
    {
        return $this->json(array_map(fn (Room $r) => $r->toArray(), $this->em->getRepository(Room::class)->findBy([], ['level' => 'DESC', 'row' => 'ASC', 'col' => 'ASC'])));
    }

    #[Route('/rooms/{id}/screen', methods: ['PUT'], requirements: ['id' => '[a-z0-9-]{2,40}'])]
    #[IsGranted('ROLE_EDITOR')]
    public function updateScreen(string $id, #[MapRequestPayload] ScreenInput $in): JsonResponse
    {
        $r = $this->em->find(Room::class, $id) ?? throw $this->createNotFoundException('Salle introuvable');
        $r->metrics = array_map(fn ($m) => ['label' => trim($m->label), 'value' => trim($m->value)], $in->metrics);
        $this->em->flush();
        $this->audit->log('room.screen_update', $id, ['metrics' => $r->metrics]);
        return $this->json($r->toArray());
    }

    /* ---------- episodes ---------- */

    #[Route('/episodes', methods: ['GET'])]
    public function episodes(): JsonResponse
    {
        return $this->json(array_map(fn (Episode $e) => $e->toArray(), $this->em->getRepository(Episode::class)->findBy([], ['number' => 'ASC'])));
    }

    #[Route('/episodes/{id}', methods: ['GET'], requirements: ['id' => '\d{1,9}'])]
    public function episode(int $id): JsonResponse
    {
        $e = $this->em->find(Episode::class, $id) ?? throw $this->createNotFoundException('Épisode introuvable');
        return $this->json($e->toArray(true));
    }

    #[Route('/episodes/{id}', methods: ['PUT'], requirements: ['id' => '\d{1,9}'])]
    #[IsGranted('ROLE_EDITOR')]
    public function updateEpisode(int $id, #[MapRequestPayload] EpisodeInput $in): JsonResponse
    {
        $e = $this->em->find(Episode::class, $id) ?? throw $this->createNotFoundException('Épisode introuvable');
        $e->title = trim($in->title);
        $e->hook = trim($in->hook);
        $e->format = $in->format;
        $e->content = trim($in->content);
        $e->status = $in->status;
        $e->publishDate = $in->publishDate ? new \DateTimeImmutable($in->publishDate) : null;
        $e->caption = $in->caption;
        $e->cta = trim($in->cta);
        $e->updatedAt = new \DateTimeImmutable();
        $this->em->flush();
        $this->audit->log('episode.update', (string) $id, ['title' => $e->title, 'status' => $e->status]);
        return $this->json($e->toArray());
    }

    #[Route('/episodes/{id}/shots', methods: ['PUT'], requirements: ['id' => '\d{1,9}'])]
    #[IsGranted('ROLE_EDITOR')]
    public function updateShots(int $id, #[MapRequestPayload] ShotsInput $in): JsonResponse
    {
        $e = $this->em->find(Episode::class, $id) ?? throw $this->createNotFoundException('Épisode introuvable');
        $shots = array_map(fn ($s) => (array) $s, $in->shots);
        $errors = ShotRules::errors($shots);
        $rooms = array_merge(['overview'], array_map(fn (Room $r) => $r->id, $this->em->getRepository(Room::class)->findAll()));
        foreach ($shots as $i => $s) {
            if (!in_array($s['roomId'], $rooms, true)) {
                $errors[] = ['path' => "shots.$i.roomId", 'message' => 'salle inconnue'];
            }
        }
        if ($errors) {
            return JsonAuthHandler::error(400, 'validation_error', 'Données invalides', $errors);
        }
        $e->replaceShots($shots);
        $this->em->flush();
        $this->audit->log('episode.shots_update', (string) $id, ['count' => count($shots)]);
        return $this->json($e->toArray(true));
    }
}
