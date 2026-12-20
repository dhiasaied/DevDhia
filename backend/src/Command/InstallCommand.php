<?php

namespace App\Command;

use App\Entity\Department;
use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Room;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

/**
 * Idempotent seed: the DevDhia company from the production plan (11 departments, 15 rooms,
 * 50 people, 16 episodes incl. the 13-shot pilot) and the first administrator.
 */
#[AsCommand(name: 'app:install', description: 'Seed DevDhia content and create the first admin')]
final class InstallCommand extends Command
{
    public const SERIES_START = '2026-12-07';

    public function __construct(
        private EntityManagerInterface $em,
        private UserPasswordHasherInterface $hasher,
        private string $dataFile,
        #[Autowire('%env(ADMIN_EMAIL)%')] private string $adminEmail,
        #[Autowire('%env(default::ADMIN_PASSWORD)%')] private ?string $adminPassword,
        private \App\Service\Settings $settings,
        #[Autowire('%env(default::CONTACT_EMAIL)%')] private ?string $contactEmail = null,
        #[Autowire('%env(default::CONTACT_WHATSAPP)%')] private ?string $contactWhatsapp = null,
        #[Autowire('%env(default::CONTACT_LINKEDIN)%')] private ?string $contactLinkedin = null,
    ) {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        if ($this->em->getRepository(Department::class)->count([]) === 0) {
            $this->seed();
            $io->success('DevDhia content seeded: 11 departments, 15 rooms, 50 people, 16 episodes.');
        } else {
            $io->note('Content already present.');
        }

        // contact details: initial values from the environment, then edited in the back-office (AI settings › Contact)
        foreach (['contact_email' => $this->contactEmail, 'contact_whatsapp' => preg_replace('/\D/', '', (string) $this->contactWhatsapp), 'contact_linkedin' => $this->contactLinkedin] as $key => $value) {
            if ((string) $value !== '' && $this->settings->get($key) === null) {
                $this->settings->set($key, (string) $value);
                $io->note("Contact setting {$key} initialised from the environment.");
            }
        }

        if ($this->em->getRepository(User::class)->count([]) === 0) {
            $password = $this->adminPassword ?: 'Dd-' . rtrim(strtr(base64_encode(random_bytes(12)), '+/', '-_'), '=') . 'a1';
            $admin = new User($this->adminEmail, 'Administrator', 'admin');
            $admin->setPassword($this->hasher->hashPassword($admin, $password));
            $this->em->persist($admin);
            $this->em->flush();
            $io->success("First admin created: {$this->adminEmail}");
            if (!$this->adminPassword) {
                $io->warning("One-time password: {$password}\nChange it after your first login.");
            }
        }
        return Command::SUCCESS;
    }

    /** Mon / Wed / Fri publishing rhythm (3 reels a week). */
    public static function schedule(string $firstMonday, int $count): array
    {
        $out = [];
        $base = new \DateTimeImmutable($firstMonday);
        for ($week = 0; count($out) < $count; $week++) {
            foreach ([0, 2, 4] as $o) {
                if (count($out) < $count) {
                    $out[] = $base->modify('+' . ($week * 7 + $o) . ' days');
                }
            }
        }
        return $out;
    }

    private function seed(): void
    {
        $data = json_decode((string) file_get_contents($this->dataFile), true, 512, JSON_THROW_ON_ERROR);
        $depts = [];
        foreach ($data['departments'] as $d) {
            $depts[$d['id']] = new Department($d['id'], $d['name'], $d['color'], $d['target'], $d['description'], $d['sort']);
            $this->em->persist($depts[$d['id']]);
        }
        foreach ($data['rooms'] as $r) {
            $this->em->persist(new Room($r['id'], $r['name'], $r['level'], $r['col'], $r['row'], $r['cols'], $r['rows'],
                $r['departmentId'] ? $depts[$r['departmentId']] : null, $r['color'], $r['props'], $r['description'], $data['screens'][$r['id']] ?? []));
        }
        foreach ($data['employees'] as $e) {
            $this->em->persist(new Employee($e['firstName'], $e['role'], $depts[$e['departmentId']], $e['team'], $e['status'], $e['statusText'], $e['lastName'] ?? ''));
        }
        $dates = self::schedule(self::SERIES_START, count($data['episodes']));
        foreach ($data['episodes'] as $i => $ep) {
            $pilot = $ep['number'] === 1;
            $e = new Episode($ep['number'], $ep['title'], $ep['hook'], $ep['format'], $ep['content'], $pilot ? 'scripted' : 'idea', $dates[$i],
                $pilot ? $data['pilotCaption'] : '', $pilot ? 'Comment DEVDHIA' : '');
            if ($pilot) {
                $e->replaceShots($data['pilotShots']);
            }
            $this->em->persist($e);
        }
        $this->em->flush();
    }
}
