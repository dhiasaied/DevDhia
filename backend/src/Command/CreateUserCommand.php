<?php

namespace App\Command;

use App\Dto\PasswordPolicy;
use App\Entity\User;
use App\Security\TwoFactor;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Validator\Validator\ValidatorInterface;

/**
 * Ops helper: create a back-office account. Without --password-env a strong password is generated;
 * --write-env appends DEVDHIA_EMAIL / DEVDHIA_PASSWORD to the given file (for the reel exporter and E2E tests).
 */
#[AsCommand(name: 'app:user:create', description: 'Create a back-office account')]
final class CreateUserCommand extends Command
{
    public function __construct(
        private EntityManagerInterface $em,
        private UserPasswordHasherInterface $hasher,
        private ValidatorInterface $validator,
        private TwoFactor $twoFactor,
        #[Autowire('%kernel.project_dir%')] private string $projectDir,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addArgument('email', InputArgument::REQUIRED)
            ->addOption('role', null, InputOption::VALUE_REQUIRED, 'admin|editor|viewer', 'viewer')
            ->addOption('name', null, InputOption::VALUE_REQUIRED, 'Display name')
            ->addOption('password-env', null, InputOption::VALUE_REQUIRED, 'Read the password from this environment variable')
            ->addOption('write-env', null, InputOption::VALUE_REQUIRED, 'Append the credentials to this env file (e.g. ../.env.e2e)')
            ->addOption('with-2fa', null, InputOption::VALUE_NONE, 'Turn on TOTP two-factor authentication; the secret goes to --write-env as DEVDHIA_TOTP_SECRET');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $email = mb_strtolower(trim((string) $input->getArgument('email')));
        $role = (string) $input->getOption('role');
        if (!isset(User::ROLES[$role]) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $io->error('Invalid email or role (admin|editor|viewer).');
            return Command::INVALID;
        }
        if ($this->em->getRepository(User::class)->findOneBy(['email' => $email])) {
            $io->error("A user with {$email} already exists.");
            return Command::FAILURE;
        }
        $envVar = $input->getOption('password-env');
        $password = $envVar ? (string) getenv($envVar) : 'Dd-' . rtrim(strtr(base64_encode(random_bytes(15)), '+/', '-_'), '=') . 'a1';
        $violations = $this->validator->validate($password, new PasswordPolicy());
        if (count($violations)) {
            $io->error('Password rejected: ' . $violations[0]->getMessage());
            return Command::FAILURE;
        }
        $user = new User($email, (string) ($input->getOption('name') ?? $email), $role);
        $user->setPassword($this->hasher->hashPassword($user, $password));
        $secret = null;
        if ($input->getOption('with-2fa')) {
            if (!$input->getOption('write-env')) {
                $io->error('--with-2fa needs --write-env to store the TOTP secret.');
                return Command::INVALID;
            }
            $secret = $this->twoFactor->newSecret();
            $this->twoFactor->enable($user, $secret, 0);
        }
        $this->em->persist($user);
        $this->em->flush();

        if ($file = $input->getOption('write-env')) {
            $path = str_starts_with($file, '/') || preg_match('/^[A-Za-z]:/', $file) ? $file : $this->projectDir . '/' . $file;
            file_put_contents($path, "DEVDHIA_EMAIL={$email}\nDEVDHIA_PASSWORD={$password}\n" . ($secret ? "DEVDHIA_TOTP_SECRET={$secret}\n" : ''), FILE_APPEND);
            $io->success("Created {$role} {$email}; credentials written to {$file}");
        } elseif (!$envVar) {
            $io->success("Created {$role} {$email}");
            $io->warning("One-time password: {$password}");
        } else {
            $io->success("Created {$role} {$email}");
        }
        return Command::SUCCESS;
    }
}
