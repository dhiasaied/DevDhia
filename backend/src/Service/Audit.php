<?php

namespace App\Service;

use App\Entity\AuditLog;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\RequestStack;

/** Append-only audit trail (logins, content changes, AI generations, settings). */
final class Audit
{
    public function __construct(private EntityManagerInterface $em, private Security $security, private RequestStack $requests) {}

    public function log(string $action, string $target = '', array $details = [], ?string $email = null): void
    {
        $user = $this->security->getUser();
        $email ??= $user instanceof User ? $user->getEmail() : null;
        $ip = $this->requests->getMainRequest()?->getClientIp() ?? 'cli';
        $this->em->persist(new AuditLog($email, $action, mb_substr($target, 0, 180), $ip, $details));
        $this->em->flush();
    }
}
