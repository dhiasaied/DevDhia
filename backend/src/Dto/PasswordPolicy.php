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
            new Assert\Length(min: 12, max: 200, minMessage: 'At least 12 characters.'),
            new Assert\Regex('/[a-z]/', message: 'At least one lowercase letter.'),
            new Assert\Regex('/[A-Z]/', message: 'At least one uppercase letter.'),
            new Assert\Regex('/[0-9]/', message: 'At least one digit.'),
        ];
    }
}
