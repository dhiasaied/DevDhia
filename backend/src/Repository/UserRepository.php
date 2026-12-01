<?php

namespace App\Repository;

use App\Entity\User;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;
use Symfony\Component\Security\Core\Exception\UnsupportedUserException;
use Symfony\Component\Security\Core\User\PasswordAuthenticatedUserInterface;
use Symfony\Component\Security\Core\User\PasswordUpgraderInterface;

/** @extends ServiceEntityRepository<User> */
class UserRepository extends ServiceEntityRepository implements PasswordUpgraderInterface
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, User::class);
    }

    /** Rehash transparently when the hashing algorithm/cost changes. */
    public function upgradePassword(PasswordAuthenticatedUserInterface $user, string $newHashedPassword): void
    {
        if (!$user instanceof User) {
            throw new UnsupportedUserException();
        }
        $user->setPassword($newHashedPassword);
        $this->getEntityManager()->flush();
    }

    public function countActiveAdmins(?int $exceptId = null): int
    {
        $qb = $this->createQueryBuilder('u')->select('COUNT(u.id)')
            ->where("u.role = 'admin'")->andWhere('u.disabled = false');
        if ($exceptId) {
            $qb->andWhere('u.id <> :id')->setParameter('id', $exceptId);
        }
        return (int) $qb->getQuery()->getSingleScalarResult();
    }
}
