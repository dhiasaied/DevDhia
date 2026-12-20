<?php

namespace App\Tests;

use App\Entity\Lead;
use App\Entity\User;
use OTPHP\TOTP;
use Symfony\Component\Mime\Email;

final class FeatureTest extends ApiTestCase
{
    /* ---------------- two-factor authentication ---------------- */

    public function testAdminLoginNeedsAValidOneTimeCodeWhichCannotBeReplayed(): void
    {
        [$s, $b] = $this->api('POST', '/api/auth/login', self::ADMIN);
        self::assertSame([401, 'otp_required'], [$s, $b['error']['code']]);
        [$s, $b] = $this->api('POST', '/api/auth/login', self::ADMIN + ['otp' => '000000']);
        self::assertSame([401, 'otp_invalid'], [$s, $b['error']['code']]);

        $code = TOTP::createFromSecret(self::ADMIN_TOTP)->now();
        [$s] = $this->api('POST', '/api/auth/login', self::ADMIN + ['otp' => $code]);
        self::assertSame(200, $s);
        $this->logout();
        [$s, $b] = $this->api('POST', '/api/auth/login', self::ADMIN + ['otp' => $code]);
        self::assertSame([401, 'otp_invalid'], [$s, $b['error']['code']], 'a code is accepted only once');
    }

    public function testAdminWithout2faIsForcedToEnrolThenGetsBackupCodes(): void
    {
        $hasher = static::getContainer()->get('security.user_password_hasher');
        $u = new User('new-admin@test.local', 'New', 'admin');
        $u->setPassword($hasher->hashPassword($u, 'Admin-Password-2'));
        $this->em->persist($u);
        $this->em->flush();

        $this->login(['email' => 'new-admin@test.local', 'password' => 'Admin-Password-2']);
        [$s, $b] = $this->api('GET', '/api/users');
        self::assertSame([403, 'twofa_required'], [$s, $b['error']['code']]);

        [$s, $setup] = $this->api('POST', '/api/auth/2fa/setup');
        self::assertSame(200, $s);
        self::assertStringStartsWith('otpauth://totp/DevDhia', $setup['uri']);
        [$s] = $this->api('POST', '/api/auth/2fa/enable', ['code' => '123456']);
        self::assertSame(400, $s);
        [$s, $en] = $this->api('POST', '/api/auth/2fa/enable', ['code' => TOTP::createFromSecret($setup['secret'])->now()]);
        self::assertSame(200, $s);
        self::assertCount(10, $en['backupCodes']);
        [$s] = $this->api('GET', '/api/users');
        self::assertSame(200, $s);

        // a backup code works once
        $this->logout();
        [$s] = $this->api('POST', '/api/auth/login', ['email' => 'new-admin@test.local', 'password' => 'Admin-Password-2', 'otp' => $en['backupCodes'][0]]);
        self::assertSame(200, $s);
        $this->logout();
        [$s] = $this->api('POST', '/api/auth/login', ['email' => 'new-admin@test.local', 'password' => 'Admin-Password-2', 'otp' => $en['backupCodes'][0]]);
        self::assertSame(401, $s);

        $this->em->clear();
        $stored = $this->em->getRepository(User::class)->findOneBy(['email' => 'new-admin@test.local']);
        self::assertStringNotContainsString($setup['secret'], (string) $stored->totpSecret, 'TOTP secret encrypted at rest');
    }

    /* ---------------- password reset ---------------- */

    public function testPasswordResetByEmail(): void
    {
        [$s, $b] = $this->api('POST', '/api/auth/forgot-password', ['email' => 'ghost@test.local', 'captcha' => self::CAPTCHA_OK]);
        self::assertSame(200, $s);
        self::assertEmailCount(0);
        $neutral = $b['message'];

        [$s, $b] = $this->api('POST', '/api/auth/forgot-password', ['email' => self::EDITOR['email'], 'captcha' => self::CAPTCHA_OK]);
        self::assertSame(200, $s);
        self::assertSame($neutral, $b['message'], 'same answer whether or not the account exists');
        self::assertEmailCount(1);
        $mail = self::getMailerMessage();
        self::assertInstanceOf(Email::class, $mail);
        self::assertSame('Reset your DevDhia password', $mail->getSubject());
        preg_match('#reset-password\?token=([A-Za-z0-9_-]+)#', (string) $mail->getTextBody(), $m);
        $token = $m[1];

        [$s] = $this->api('POST', '/api/auth/reset-password', ['token' => $token, 'password' => 'weak']);
        self::assertSame(400, $s);
        [$s] = $this->api('POST', '/api/auth/reset-password', ['token' => $token, 'password' => 'Brand-New-Pass-9']);
        self::assertSame(200, $s);
        [$s, $b] = $this->api('POST', '/api/auth/reset-password', ['token' => $token, 'password' => 'Another-Pass-99']);
        self::assertSame([400, 'invalid_token'], [$s, $b['error']['code']], 'single use');
        $this->login(['email' => self::EDITOR['email'], 'password' => 'Brand-New-Pass-9']);
    }

    public function testForgotPasswordNeedsTheCaptcha(): void
    {
        [$s, $b] = $this->api('POST', '/api/auth/forgot-password', ['email' => self::EDITOR['email'], 'captcha' => 'bad']);
        self::assertSame([400, 'captcha_failed'], [$s, $b['error']['code']]);
    }

    /* ---------------- project request: captcha, e-mails, consent ---------------- */

    public function testProjectRequestSendsTwoEmailsWithTheReference(): void
    {
        [$s, $b] = $this->api('POST', '/api/public/leads', $this->lead());
        self::assertSame(201, $s);
        self::assertMatchesRegularExpression('/^DD-\d{5}$/', $b['reference']);
        self::assertEmailCount(2);
        [$owner, $client] = self::getMailerMessages();
        self::assertSame(['dhia-test@devdhia.local'], array_map(fn ($a) => $a->getAddress(), $owner->getTo()));
        self::assertStringContainsString($b['reference'], $owner->getSubject());
        self::assertSame('sana@client.example', $client->getTo()[0]->getAddress());
        self::assertStringContainsString($b['reference'], (string) $client->getHtmlBody());
        self::assertStringContainsString('https://wa.me/21692021578', (string) $client->getHtmlBody());

        $this->em->clear();
        $lead = $this->em->getRepository(Lead::class)->findOneBy([]);
        self::assertNotNull($lead->consentAt);
        self::assertSame('2026-12-02', $lead->privacyVersion);
        self::assertSame('skipped', $lead->triageStatus, 'no AI key configured');
    }

    public function testProjectRequestValidationCaptchaHoneypotConsent(): void
    {
        [$s, $b] = $this->api('POST', '/api/public/leads', $this->lead(['captcha' => 'bad']));
        self::assertSame([400, 'captcha_failed'], [$s, $b['error']['code']]);
        [$s, $b] = $this->api('POST', '/api/public/leads', $this->lead(['website' => 'http://spam', 'consent' => false, 'description' => 'short']));
        self::assertSame(400, $s);
        $byPath = array_column($b['error']['details'], 'message', 'path');
        self::assertSame('Please accept the privacy policy to continue.', $byPath['consent']);
        self::assertSame('Please describe your project in at least 30 characters.', $byPath['description']);
        self::assertArrayHasKey('website', $byPath);
        self::assertEmailCount(0);
    }

    /* ---------------- contact details ---------------- */

    public function testContactDetailsAreEditableAndScraperResistant(): void
    {
        [, $site] = $this->api('GET', '/api/public/site');
        self::assertSame(['u' => strrev('dhia-test'), 'd' => strrev('devdhia.local')], $site['contact']['email']);
        self::assertStringNotContainsString('dhia-test@devdhia.local', json_encode($site), 'the address is never sent in one piece');
        self::assertSame('+216 92 021 578', $site['contact']['whatsapp']['display']);
        self::assertSame("https://wa.me/21692021578?text=Hello%20DevDhia%2C%20I%27d%20like%20to%20discuss%20a%20project", $site['contact']['whatsapp']['url']);
        self::assertSame('https://linkedin.com/in/saied-dhia', $site['contact']['linkedin']);

        $this->login(self::ADMIN);
        [$s, $b] = $this->api('PUT', '/api/settings/contact', ['email' => 'hello@devdhia.test', 'whatsapp' => '+216 11 222 333', 'whatsappMessage' => 'Hi', 'linkedin' => 'https://linkedin.com/in/x']);
        self::assertSame(200, $s);
        self::assertSame('+216 11 222 333', $b['contact']['whatsapp']);
        [$s] = $this->api('PUT', '/api/settings/contact', ['email' => 'nope', 'whatsapp' => 'abc', 'linkedin' => 'https://evil.example']);
        self::assertSame(400, $s);
        [, $site] = $this->api('GET', '/api/public/site');
        self::assertSame('https://wa.me/21611222333?text=Hi', $site['contact']['whatsapp']['url']);
    }

    /* ---------------- portfolio & testimonials ---------------- */

    public function testCaseStudiesArePublicOnlyWhenPublished(): void
    {
        $this->login(self::EDITOR);
        $cs = ['slug' => 'gym-booking', 'title' => 'Gym booking app', 'summary' => 'Booking for 12 gyms.', 'services' => ['mobile', 'design'], 'results' => ['4.8 rating'], 'published' => false];
        [$s, $created] = $this->api('POST', '/api/case-studies', $cs);
        self::assertSame(201, $s);
        [$s] = $this->api('POST', '/api/case-studies', $cs);
        self::assertSame(409, $s, 'slug is unique');
        [, $public] = $this->api('GET', '/api/public/work');
        self::assertSame([], $public);
        $this->api('PUT', "/api/case-studies/{$created['id']}", ['published' => true] + $cs);
        [, $public] = $this->api('GET', '/api/public/work');
        self::assertSame('gym-booking', $public[0]['slug']);
        [$s] = $this->api('GET', '/api/public/work/gym-booking');
        self::assertSame(200, $s);
        $this->client->request('GET', '/sitemap.xml');
        self::assertStringContainsString('/work/gym-booking', (string) $this->client->getResponse()->getContent());
    }

    public function testTestimonialsNeedConsentToBePublished(): void
    {
        $this->login(self::EDITOR);
        $t = ['author' => 'Amel', 'company' => 'FitClub', 'quote' => 'They shipped our app on time.', 'published' => true, 'consent' => false];
        [$s, $b] = $this->api('POST', '/api/testimonials', $t);
        self::assertSame(400, $s);
        self::assertSame('consent', $b['error']['details'][0]['path']);
        [$s] = $this->api('POST', '/api/testimonials', ['consent' => true] + $t);
        self::assertSame(201, $s);
        [, $public] = $this->api('GET', '/api/public/testimonials');
        self::assertSame('Amel', $public[0]['author']);
        self::assertArrayNotHasKey('consent', $public[0]);
    }

    /* ---------------- SEO ---------------- */

    public function testSitemapAndRobots(): void
    {
        $this->client->request('GET', '/sitemap.xml');
        $res = $this->client->getResponse();
        self::assertSame(200, $res->getStatusCode());
        self::assertStringContainsString('application/xml', (string) $res->headers->get('Content-Type'));
        foreach (['/project', '/contact', '/privacy', '/work'] as $p) {
            self::assertStringContainsString("http://localhost:5196{$p}</loc>", (string) $res->getContent());
        }
        self::assertStringNotContainsString('/admin', (string) $res->getContent());
        $this->client->request('GET', '/robots.txt');
        $robots = (string) $this->client->getResponse()->getContent();
        self::assertStringContainsString('Disallow: /admin', $robots);
        self::assertStringContainsString('Sitemap: http://localhost:5196/sitemap.xml', $robots);
    }

    /* ---------------- privacy-friendly analytics ---------------- */

    public function testAnalyticsAreCookielessAndRespectDoNotTrack(): void
    {
        $this->api('POST', '/api/public/analytics', ['path' => '/work?utm=x'], ['User-Agent' => 'A']);
        $this->api('POST', '/api/public/analytics', ['path' => '/work'], ['User-Agent' => 'A']);   // same visitor
        $this->api('POST', '/api/public/analytics', ['path' => '/work'], ['User-Agent' => 'B']);   // another visitor
        $this->api('POST', '/api/public/analytics', ['path' => '/work'], ['DNT' => '1']);           // not counted
        $this->api('POST', '/api/public/analytics', ['path' => '/admin/users']);                  // never counted
        self::assertEmpty($this->client->getResponse()->headers->getCookies(), 'no cookie set');
        $this->login(self::ADMIN);
        [, $i] = $this->api('GET', '/api/insights');
        self::assertSame([['path' => '/work', 'views' => 3, 'visitors' => 2]], $i['traffic']['pages']);
    }

    /* ---------------- health ---------------- */

    public function testHealthDetailsAreProtected(): void
    {
        [$s] = $this->api('GET', '/api/health/details');
        self::assertSame(404, $s);
        $this->login(self::ADMIN);
        [$s, $b] = $this->api('GET', '/api/health/details');
        self::assertSame(200, $s);
        self::assertSame('ok', $b['checks']['db']);
        self::assertArrayHasKey('backup', $b['checks']);
        self::assertArrayHasKey('queue', $b['checks']);
    }

    /* ---------------- GDPR ---------------- */

    public function testExportAndErasureOfAProjectRequest(): void
    {
        [, $b] = $this->api('POST', '/api/public/leads', $this->lead());
        $this->login(self::VIEWER);
        [, $leads] = $this->api('GET', '/api/leads');
        $id = $leads[0]['id'];
        [$s] = $this->api('DELETE', "/api/leads/{$id}");
        self::assertSame(403, $s, 'viewers cannot erase');
        $this->logout();
        $this->login(self::EDITOR);
        $this->client->request('GET', "/api/leads/{$id}/export");
        self::assertStringContainsString('attachment', (string) $this->client->getResponse()->headers->get('Content-Disposition'));
        self::assertStringContainsString('sana@client.example', (string) $this->client->getResponse()->getContent());
        [$s] = $this->api('DELETE', "/api/leads/{$id}");
        self::assertSame(204, $s);
        [, $leads] = $this->api('GET', '/api/leads');
        self::assertSame([], $leads);
    }

    public function testRetentionPurgeDeletesOldRequests(): void
    {
        $this->api('POST', '/api/public/leads', $this->lead());
        $this->api('POST', '/api/public/leads', $this->lead(['email' => 'old@client.example']));
        $this->em->clear();
        $old = $this->em->getRepository(Lead::class)->findOneBy(['email' => 'old@client.example']);
        $old->createdAt = new \DateTimeImmutable('-25 months');
        $this->em->flush();
        $this->api('POST', '/api/public/leads', $this->lead(['email' => 'won@client.example']));
        $this->em->clear();
        $won = $this->em->getRepository(Lead::class)->findOneBy(['email' => 'won@client.example']);
        $won->createdAt = new \DateTimeImmutable('-30 months');
        $won->status = 'won'; // became a client: kept under the contract, not the lead schedule
        $this->em->flush();
        $out = $this->console('app:leads:purge');
        self::assertStringContainsString('Deleted 1 project request(s) older than 24 months', $out);
        $this->em->clear();
        self::assertSame(2, $this->em->getRepository(Lead::class)->count([]));
        self::assertNotNull($this->em->getRepository(Lead::class)->findOneBy(['email' => 'won@client.example']));
    }

    public function testCreateUserWithTwoFactorWritesTheSecret(): void
    {
        $file = static::getContainer()->getParameter('kernel.project_dir') . '/var/e2e-test.env';
        @unlink($file);
        $out = $this->console('app:user:create', ['email' => 'tfa@devdhia.local', '--role' => 'admin', '--with-2fa' => true, '--write-env' => $file]);
        self::assertStringContainsString('Created admin tfa@devdhia.local', $out);
        $env = (string) file_get_contents($file);
        self::assertMatchesRegularExpression('/^DEVDHIA_TOTP_SECRET=[A-Z2-7]{16,}$/m', $env);
        $this->em->clear();
        $u = $this->em->getRepository(\App\Entity\User::class)->findOneBy(['email' => 'tfa@devdhia.local']);
        self::assertTrue($u->totpEnabled);
        @unlink($file);
    }

    public function testBackupCommandWritesAFile(): void
    {
        $dir = static::getContainer()->getParameter('kernel.project_dir') . '/var/backups-test';
        $start = time() - 1;
        $out = $this->console('app:backup');
        self::assertStringContainsString('Backup written', $out);
        // Expired backups are pruned in the same run, so look for the fresh file rather than counting.
        $fresh = array_filter(glob($dir . '/devdhia-*') ?: [], fn ($f) => filemtime($f) >= $start);
        self::assertNotEmpty($fresh);
    }
}
