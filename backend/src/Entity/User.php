<?php

namespace App\Entity;

use App\Repository\UserRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Security\Core\User\EquatableInterface;
use Symfony\Component\Security\Core\User\PasswordAuthenticatedUserInterface;
use Symfony\Component\Security\Core\User\UserInterface;

#[ORM\Entity(repositoryClass: UserRepository::class)]
#[ORM\Table(name: 'app_user')]
class User implements UserInterface, PasswordAuthenticatedUserInterface, EquatableInterface
{
    public const ROLES = ['admin' => 'ROLE_ADMIN', 'editor' => 'ROLE_EDITOR', 'viewer' => 'ROLE_VIEWER'];

    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\Column(length: 180, unique: true)]
    private string $email;

    #[ORM\Column(length: 80)]
    private string $name;

    /** one of admin|editor|viewer */
    #[ORM\Column(length: 10)]
    private string $role = 'viewer';

    #[ORM\Column]
    private string $password = '';

    #[ORM\Column]
    private bool $disabled = false;

    #[ORM\Column]
    private int $failedLogins = 0;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $lockedUntil = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $lastLoginAt = null;

    /** Bumped on password change / disable: invalidates every other session. */
    #[ORM\Column]
    private int $sessionVersion = 1;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $createdAt;

    /** TOTP secret, encrypted at rest (Crypto). Null until two-factor authentication is enabled. */
    #[ORM\Column(type: Types::TEXT, nullable: true)]
    public ?string $totpSecret = null;

    #[ORM\Column(options: ['default' => false])]
    public bool $totpEnabled = false;

    /** Last accepted TOTP time step: a code can never be replayed. */
    #[ORM\Column(nullable: true)]
    public ?int $totpLastStep = null;

    /** @var string[]|null SHA-256 hashes of the single-use backup codes */
    #[ORM\Column(type: Types::JSON, nullable: true)]
    public ?array $backupCodes = null;

    /** SHA-256 of the password-reset token (the token itself is only ever in the e-mail). */
    #[ORM\Column(length: 64, nullable: true)]
    public ?string $resetTokenHash = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    public ?\DateTimeImmutable $resetExpiresAt = null;

    public function __construct(string $email, string $name, string $role)
    {
        $this->email = mb_strtolower(trim($email));
        $this->name = $name;
        $this->setRole($role);
        $this->createdAt = new \DateTimeImmutable();
    }

    public function getId(): ?int { return $this->id; }
    public function getEmail(): string { return $this->email; }
    public function getName(): string { return $this->name; }
    public function setName(string $n): void { $this->name = $n; }
    public function getRole(): string { return $this->role; }
    public function setRole(string $role): void
    {
        if (!isset(self::ROLES[$role])) {
            throw new \InvalidArgumentException('Unknown role');
        }
        $this->role = $role;
    }
    public function getUserIdentifier(): string { return $this->email; }
    public function getRoles(): array { return [self::ROLES[$this->role]]; }
    public function getPassword(): string { return $this->password; }
    public function setPassword(string $hash): void { $this->password = $hash; $this->sessionVersion++; }
    public function isDisabled(): bool { return $this->disabled; }
    public function setDisabled(bool $d): void { if ($d && !$this->disabled) { $this->sessionVersion++; } $this->disabled = $d; }
    public function getFailedLogins(): int { return $this->failedLogins; }
    public function getLockedUntil(): ?\DateTimeImmutable { return $this->lockedUntil; }
    public function isLocked(): bool { return $this->lockedUntil !== null && $this->lockedUntil > new \DateTimeImmutable(); }
    public function getLastLoginAt(): ?\DateTimeImmutable { return $this->lastLoginAt; }
    public function getSessionVersion(): int { return $this->sessionVersion; }
    public function getCreatedAt(): \DateTimeImmutable { return $this->createdAt; }

    public function recordFailure(int $max, int $lockMinutes): void
    {
        $this->failedLogins++;
        if ($this->failedLogins >= $max) {
            $this->lockedUntil = new \DateTimeImmutable("+{$lockMinutes} minutes");
        }
    }

    public function recordSuccess(): void
    {
        $this->failedLogins = 0;
        $this->lockedUntil = null;
        $this->lastLoginAt = new \DateTimeImmutable();
    }

    public function unlock(): void { $this->failedLogins = 0; $this->lockedUntil = null; }

    public function eraseCredentials(): void {}

    /** Only these fields go into the session (never the password hash). */
    public function __serialize(): array
    {
        return ['id' => $this->id, 'email' => $this->email, 'sv' => $this->sessionVersion, 'role' => $this->role];
    }

    public function __unserialize(array $data): void
    {
        $this->id = $data['id'];
        $this->email = $data['email'];
        $this->password = '';
        $this->sessionVersion = $data['sv'];
        $this->role = $data['role'];
        $this->name = '';
        $this->createdAt = new \DateTimeImmutable();
    }

    /** The session stays valid only while id, role and session version match and the account is active. */
    public function isEqualTo(UserInterface $user): bool
    {
        return $user instanceof self
            && $user->getId() === $this->id
            && $user->getSessionVersion() === $this->sessionVersion
            && $user->getRole() === $this->role
            && !$user->isDisabled();
    }

    public function toArray(): array
    {
        return [
            'id' => $this->id, 'email' => $this->email, 'name' => $this->name, 'role' => $this->role,
            'disabled' => $this->disabled, 'locked' => $this->isLocked(), 'twoFactor' => $this->totpEnabled,
            'lastLoginAt' => $this->lastLoginAt?->format(DATE_ATOM), 'createdAt' => $this->createdAt->format(DATE_ATOM),
        ];
    }
}
