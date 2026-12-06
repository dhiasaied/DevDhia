<?php

namespace App\Service;

use App\Entity\Lead;
use App\Entity\User;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Mime\Address;
use Symfony\Component\Mime\Email;

/**
 * Transactional e-mails (sent asynchronously through Messenger): new-request notification to the owner,
 * confirmation to the client with their DD-xxxxx reference, and password reset.
 */
final class Emails
{
    private const LABELS = [
        'web' => 'Website / web app', 'mobile' => 'Mobile app', 'desktop' => 'Desktop software', 'game' => 'Video game', 'design' => 'Design / UI-UX', 'other' => 'Other',
        '<10k' => 'Under €10k', '10-30k' => '€10k–30k', '30-80k' => '€30k–80k', '80k+' => '€80k and more', 'unknown' => 'Not sure yet',
    ];

    public function __construct(
        private MailerInterface $mailer,
        private Settings $settings,
        #[Autowire('%env(MAILER_FROM)%')] private string $from,
        #[Autowire('%env(APP_URL)%')] private string $appUrl,
    ) {}

    /** Notifies the DevDhia contact address (back-office setting) of a new project request. */
    public function leadNotification(Lead $lead): void
    {
        $to = $this->settings->contact()['email'];
        if ($to === '') {
            return;
        }
        $rows = [
            'Reference' => $lead->reference(), 'Name' => $lead->name, 'E-mail' => $lead->email, 'Company' => $lead->company ?: '—',
            'Project type' => self::LABELS[$lead->projectType] ?? $lead->projectType, 'Budget' => self::LABELS[$lead->budget] ?? $lead->budget,
            'Deadline' => $lead->deadline ?: '—',
        ];
        $link = rtrim($this->appUrl, '/') . '/admin/requests';
        $this->send(
            (new Email())->to($to)->replyTo(new Address($lead->email, $lead->name))
                ->subject("New project request {$lead->reference()} — {$lead->name}"),
            'New project request',
            self::table($rows) . '<p style="white-space:pre-wrap;margin:16px 0">' . self::e($lead->description) . '</p>'
                . self::button($link, 'Open in the back-office'),
            implode("\n", array_map(fn ($k, $v) => "{$k}: {$v}", array_keys($rows), $rows)) . "\n\n{$lead->description}\n\n{$link}",
        );
    }

    /** Confirmation to the client, with their reference and DevDhia's contact details. */
    public function leadConfirmation(Lead $lead): void
    {
        $c = $this->settings->contact();
        $contactHtml = [];
        $contactText = [];
        if ($c['email'] !== '') {
            $contactHtml[] = 'E-mail: <a href="mailto:' . self::e($c['email']) . '">' . self::e($c['email']) . '</a>';
            $contactText[] = "E-mail: {$c['email']}";
        }
        if ($c['whatsapp'] !== '') {
            $digits = preg_replace('/\D/', '', $c['whatsapp']);
            $url = 'https://wa.me/' . $digits . '?text=' . rawurlencode($c['whatsappMessage']);
            $contactHtml[] = 'WhatsApp: <a href="' . self::e($url) . '">' . self::e(Settings::formatPhone($digits)) . '</a>';
            $contactText[] = 'WhatsApp: ' . Settings::formatPhone($digits) . " ({$url})";
        }
        if ($c['linkedin'] !== '') {
            $contactHtml[] = 'LinkedIn: <a href="' . self::e($c['linkedin']) . '">' . self::e($c['linkedin']) . '</a>';
            $contactText[] = "LinkedIn: {$c['linkedin']}";
        }
        $this->send(
            (new Email())->to(new Address($lead->email, $lead->name))->subject("We received your project request ({$lead->reference()})"),
            'Thank you, ' . self::e($lead->name) . '!',
            '<p>We received your project request. Your reference is <strong style="color:#ff7a1a">' . $lead->reference() . '</strong>; please keep it for our conversations.</p>'
                . '<p>A member of the DevDhia team will read it and get back to you personally.</p>'
                . ($contactHtml ? '<p>You can also reach us directly:<br>' . implode('<br>', $contactHtml) . '</p>' : '')
                . '<p style="color:#8e97ab;font-size:12px">You receive this e-mail because you submitted the form on our website. Your data is processed according to our privacy policy: '
                . self::e(rtrim($this->appUrl, '/') . '/privacy') . '</p>',
            "Thank you, {$lead->name}!\n\nWe received your project request. Your reference is {$lead->reference()}.\nA member of the DevDhia team will read it and get back to you personally.\n\n"
                . implode("\n", $contactText) . "\n\nPrivacy policy: " . rtrim($this->appUrl, '/') . '/privacy',
        );
    }

    public function passwordReset(User $user, string $token): void
    {
        $link = rtrim($this->appUrl, '/') . '/reset-password?token=' . rawurlencode($token);
        $this->send(
            (new Email())->to(new Address($user->getEmail(), $user->getName()))->subject('Reset your DevDhia password'),
            'Reset your password',
            '<p>Someone (hopefully you) asked to reset the password of your DevDhia back-office account.</p>'
                . self::button($link, 'Choose a new password')
                . '<p style="color:#8e97ab;font-size:12px">This link is valid for 60 minutes and can be used once. If you did not ask for it, ignore this e-mail: your password stays the same.</p>',
            "Someone (hopefully you) asked to reset the password of your DevDhia back-office account.\n\nChoose a new password: {$link}\n\nThis link is valid for 60 minutes and can be used once. If you did not ask for it, ignore this e-mail.",
        );
    }

    private function send(Email $email, string $title, string $bodyHtml, string $text): void
    {
        $email->from(Address::create($this->from))->text($text)->html(self::layout($title, $bodyHtml));
        $this->mailer->send($email);
    }

    private static function layout(string $title, string $body): string
    {
        return '<!doctype html><html lang="en"><body style="margin:0;background:#0e1118;font-family:Inter,Segoe UI,Arial,sans-serif;color:#eef1f7">'
            . '<div style="max-width:560px;margin:0 auto;padding:32px 24px">'
            . '<div style="font-size:22px;font-weight:700;margin-bottom:24px">Dev<span style="color:#ff7a1a">Dhia</span></div>'
            . '<div style="background:#151a24;border:1px solid #262d3d;border-radius:14px;padding:24px">'
            . '<h1 style="font-size:20px;margin:0 0 16px">' . $title . '</h1>' . $body . '</div>'
            . '<p style="color:#8e97ab;font-size:12px;margin-top:20px">DevDhia — software development studio</p></div></body></html>';
    }

    private static function table(array $rows): string
    {
        $html = '<table style="border-collapse:collapse;width:100%">';
        foreach ($rows as $k => $v) {
            $html .= '<tr><td style="color:#8e97ab;padding:4px 12px 4px 0;white-space:nowrap">' . self::e($k) . '</td><td style="padding:4px 0">' . self::e((string) $v) . '</td></tr>';
        }
        return $html . '</table>';
    }

    private static function button(string $url, string $label): string
    {
        return '<p style="margin:20px 0"><a href="' . self::e($url) . '" style="background:#ff7a1a;color:#160a00;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">' . self::e($label) . '</a></p>';
    }

    private static function e(string $s): string
    {
        return htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    }
}
