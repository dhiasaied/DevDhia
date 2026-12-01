<?php

namespace App\Dto;

use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Lead;
use App\Entity\Shot;
use App\Entity\User;
use Symfony\Component\Validator\Constraints as Assert;

final class LeadUpdateInput
{
    public function __construct(
        #[Assert\Choice(choices: Lead::STATUSES)] public string $status = 'new',
        #[Assert\Length(max: 4000)] public string $notes = '',
    ) {}
}
