<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/** Public contact details shown in the footer, the Contact page and the confirmation screen and e-mail. */
final class ContactSettingsInput
{
    public function __construct(
        #[Assert\Email(mode: 'strict'), Assert\Length(max: 180)] public string $email = '',
        /** international number, digits and spaces only, e.g. +216 92 021 578 */
        #[Assert\Regex('/^\+?[0-9 ]{8,20}$/', message: 'Use an international number such as +216 92 021 578.')] public string $whatsapp = '',
        #[Assert\Length(max: 200)] public string $whatsappMessage = '',
        #[Assert\Regex('#^(https://([a-z]{2,3}\.)?linkedin\.com/.+)?$#', message: 'Use a https://linkedin.com/… address.'), Assert\Length(max: 200)] public string $linkedin = '',
    ) {}
}
