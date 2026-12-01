<?php

namespace App\Dto;

use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Lead;
use App\Entity\Shot;
use App\Entity\User;
use Symfony\Component\Validator\Constraints as Assert;

/** 12+ characters with upper, lower and digit. */
#[\Attribute(\Attribute::TARGET_PROPERTY | \Attribute::TARGET_PARAMETER)]
final class PasswordPolicy extends Assert\Compound
{
    protected function getConstraints(array $options): array
    {
        return [
            new Assert\Length(min: 12, max: 200, minMessage: '12 caractères minimum'),
            new Assert\Regex('/[a-z]/', message: 'une minuscule requise'),
            new Assert\Regex('/[A-Z]/', message: 'une majuscule requise'),
            new Assert\Regex('/[0-9]/', message: 'un chiffre requis'),
        ];
    }
}
