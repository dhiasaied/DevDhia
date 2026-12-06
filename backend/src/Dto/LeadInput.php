<?php

namespace App\Dto;

use App\Entity\Employee;
use App\Entity\Episode;
use App\Entity\Lead;
use App\Entity\Shot;
use App\Entity\User;
use Symfony\Component\Validator\Constraints as Assert;

final class LeadInput
{
    public function __construct(
        #[Assert\NotBlank, Assert\Length(min: 2, max: 80)] public string $name = '',
        #[Assert\NotBlank, Assert\Email(mode: 'strict'), Assert\Length(max: 180)] public string $email = '',
        #[Assert\Length(max: 120)] public string $company = '',
        #[Assert\Choice(choices: Lead::PROJECT_TYPES)] public string $projectType = 'web',
        #[Assert\Choice(choices: Lead::BUDGETS)] public string $budget = 'unknown',
        #[Assert\Length(max: 40)] public string $deadline = '',
        #[Assert\NotBlank, Assert\Length(min: 30, max: 4000, minMessage: 'Please describe your project in at least 30 characters.')] public string $description = '',
        #[Assert\IsTrue(message: 'Please accept the privacy policy to continue.')] public bool $consent = false,
        /** honeypot: humans never fill it */
        #[Assert\Blank(message: 'This field must stay empty.')] public string $website = '',
        /** Cloudflare Turnstile token (checked by the controller) */
        #[Assert\Length(max: 2048)] public string $captcha = '',
    ) {}
}
