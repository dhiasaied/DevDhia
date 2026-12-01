<?php

namespace App\Tests;

use App\Command\InstallCommand;
use App\Entity\Setting;

final class ApiTest extends ApiTestCase
{
    /* ---------- seed = the production plan ---------- */

    public function testSeedMatchesThePlan(): void
    {
        $this->login(self::VIEWER);
        [$s, $d] = $this->api('GET', '/api/dashboard');
        self::assertSame(200, $s);
        self::assertSame(['total' => 50, 'target' => 50], $d['headcount']);
        self::assertCount(11, $d['departments']);
        foreach ($d['departments'] as $dept) {
            self::assertSame($dept['target'], $dept['actual'], $dept['name']);
        }
        [, $eps] = $this->api('GET', '/api/episodes');
        self::assertCount(16, $eps);
        self::assertSame(13, $eps[0]['shotCount']);
        [, $pilot] = $this->api('GET', '/api/episodes/' . $eps[0]['id']);
        self::assertSame(55.0, (float) end($pilot['shots'])['end']);
        self::assertSame('COMMENTE **DEVDHIA**', end($pilot['shots'])['onScreen']);
        $days = array_map(fn ($e) => (int) (new \DateTimeImmutable($e['publishDate']))->format('N'), $eps);
        self::assertSame([1, 3, 5], array_values(array_unique($days)));
    }

    public function testNoLegacyNameAnywhereInThePublicData(): void
    {
        $this->client->request('GET', '/api/hq');
        self::assertStringNotContainsStringIgnoringCase('studio 50', (string) $this->client->getResponse()->getContent());
        self::assertSame(['2026-12-07', '2026-12-09', '2026-12-11', '2026-12-14'], array_map(fn ($d) => $d->format('Y-m-d'), InstallCommand::schedule('2026-12-07', 4)));
    }

    /* ---------- public ---------- */

    public function testPublicHqAndSecurityHeaders(): void
    {
        $this->client->request('GET', '/api/hq');
        $res = $this->client->getResponse();
        self::assertSame(200, $res->getStatusCode());
        $hq = json_decode((string) $res->getContent(), true);
        self::assertCount(50, $hq['employees']);
        self::assertCount(15, $hq['rooms']);
        self::assertStringContainsString("default-src 'self'", (string) $res->headers->get('Content-Security-Policy'));
        self::assertSame('nosniff', $res->headers->get('X-Content-Type-Options'));
        self::assertSame('DENY', $res->headers->get('X-Frame-Options'));
        [$s, $h] = $this->api('GET', '/api/health');
        self::assertSame([200, 'ok'], [$s, $h['db']]);
    }

    public function testUnknownApiRouteIsJson404(): void
    {
        $this->login(self::VIEWER);
        [$s, $b] = $this->api('GET', '/api/nope');
        self::assertSame(404, $s);
        self::assertSame('not_found', $b['error']['code']);
    }

    /* ---------- authentication ---------- */

    public function testLoginSessionAndMe(): void
    {
        [$s] = $this->api('GET', '/api/auth/me');
        self::assertSame(401, $s);
        $this->login(self::EDITOR);
        $cookie = $this->client->getCookieJar()->get('MOCKSESSID') ?? $this->client->getCookieJar()->all()[0] ?? null;
        self::assertNotNull($cookie);
        [$s, $me] = $this->api('GET', '/api/auth/me');
        self::assertSame(200, $s);
        self::assertSame(['email' => self::EDITOR['email'], 'role' => 'editor'], ['email' => $me['user']['email'], 'role' => $me['user']['role']]);
        $this->logout();
        [$s] = $this->api('GET', '/api/auth/me');
        self::assertSame(401, $s);
    }

    public function testPublicSessionEndpoint(): void
    {
        [$s, $b] = $this->api('GET', '/api/auth/session');
        self::assertSame([200, null], [$s, $b['user']]);
        $this->login(self::VIEWER);
        [, $b] = $this->api('GET', '/api/auth/session');
        self::assertSame('viewer', $b['user']['role']);
        self::assertArrayNotHasKey('password', $b['user']);
    }

    public function testSameMessageForUnknownEmailAndWrongPassword(): void
    {
        [$a, $ba] = $this->api('POST', '/api/auth/login', ['email' => 'ghost@test.local', 'password' => 'x']);
        [$b, $bb] = $this->api('POST', '/api/auth/login', ['email' => self::VIEWER['email'], 'password' => 'wrong']);
        self::assertSame([401, 401], [$a, $b]);
        self::assertSame($ba['error']['message'], $bb['error']['message']);
    }

    public function testAccountLocksAfterFiveFailures(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->api('POST', '/api/auth/login', ['email' => self::VIEWER['email'], 'password' => 'bad']);
        }
        [$s, $b] = $this->api('POST', '/api/auth/login', self::VIEWER);
        self::assertSame(423, $s);
        self::assertSame('locked', $b['error']['code']);
        // an admin can unlock it
        $this->login(self::ADMIN);
        [, $users] = $this->api('GET', '/api/users');
        $viewer = array_values(array_filter($users, fn ($u) => $u['email'] === self::VIEWER['email']))[0];
        self::assertTrue($viewer['locked']);
        [$s] = $this->api('POST', "/api/users/{$viewer['id']}/unlock");
        self::assertSame(200, $s);
        $this->logout();
        $this->login(self::VIEWER);
    }

    public function testPasswordChangeEndsOtherSessions(): void
    {
        $this->login(self::EDITOR);
        [$s] = $this->api('POST', '/api/auth/password', ['current' => self::EDITOR['password'], 'next' => 'New-Password-123']);
        self::assertSame(200, $s);
        [$s] = $this->api('GET', '/api/auth/me'); // this session was re-issued
        self::assertSame(200, $s);
        $this->logout();
        [$s] = $this->api('POST', '/api/auth/login', self::EDITOR);
        self::assertSame(401, $s);
        $this->login(['email' => self::EDITOR['email'], 'password' => 'New-Password-123']);
    }

    /* ---------- CSRF ---------- */

    public function testWritesNeedTheCsrfHeader(): void
    {
        $this->login(self::EDITOR);
        $this->client->request('POST', '/api/employees', [], [], ['CONTENT_TYPE' => 'application/json'], '{}');
        self::assertSame(403, $this->client->getResponse()->getStatusCode());
        self::assertSame('csrf', json_decode((string) $this->client->getResponse()->getContent(), true)['error']['code']);
    }

    public function testForeignOriginIsRejected(): void
    {
        [$s, $b] = $this->api('POST', '/api/auth/login', self::VIEWER, ['Origin' => 'https://evil.example']);
        self::assertSame(403, $s);
        self::assertSame('csrf', $b['error']['code']);
    }

    /* ---------- RBAC ---------- */

    public function testAnonymousIsRejected(): void
    {
        [$s] = $this->api('GET', '/api/employees');
        self::assertSame(401, $s);
    }

    public function testViewerReadsButCannotWrite(): void
    {
        $this->login(self::VIEWER);
        [$s] = $this->api('GET', '/api/employees');
        self::assertSame(200, $s);
        [$s] = $this->api('POST', '/api/employees', $this->newEmployee());
        self::assertSame(403, $s);
        [$s] = $this->api('GET', '/api/users');
        self::assertSame(403, $s);
    }

    public function testEditorManagesContentButNotUsers(): void
    {
        $this->login(self::EDITOR);
        [$s, $e] = $this->api('POST', '/api/employees', $this->newEmployee());
        self::assertSame(201, $s);
        [$s] = $this->api('PUT', "/api/employees/{$e['id']}", ['statusText' => 'Revue de code'] + $this->newEmployee());
        self::assertSame(200, $s);
        [$s] = $this->api('DELETE', "/api/employees/{$e['id']}");
        self::assertSame(204, $s);
        foreach (['/api/users', '/api/settings', '/api/audit'] as $url) {
            [$s] = $this->api('GET', $url);
            self::assertSame(403, $s, $url);
        }
    }

    public function testDisablingAUserEndsTheirSession(): void
    {
        $this->login(self::ADMIN);
        [$s, $u] = $this->api('POST', '/api/users', ['email' => 'temp@test.local', 'name' => 'Temp', 'role' => 'editor', 'password' => 'Temp-Password-1']);
        self::assertSame(201, $s);
        $adminCookies = $this->client->getCookieJar()->all();
        $this->client->getCookieJar()->clear();
        $this->login(['email' => 'temp@test.local', 'password' => 'Temp-Password-1']);
        $tempCookies = $this->client->getCookieJar()->all();

        $this->client->getCookieJar()->clear();
        foreach ($adminCookies as $c) $this->client->getCookieJar()->set($c);
        [$s] = $this->api('PUT', "/api/users/{$u['id']}", ['name' => 'Temp', 'role' => 'editor', 'disabled' => true]);
        self::assertSame(200, $s);

        $this->client->getCookieJar()->clear();
        foreach ($tempCookies as $c) $this->client->getCookieJar()->set($c);
        [$s] = $this->api('GET', '/api/employees');
        self::assertSame(401, $s);
    }

    public function testAdminCannotLockThemselvesOut(): void
    {
        $this->login(self::ADMIN);
        [, $me] = $this->api('GET', '/api/auth/me');
        [$s, $b] = $this->api('PUT', "/api/users/{$me['user']['id']}", ['name' => 'x', 'role' => 'viewer', 'disabled' => false]);
        self::assertSame(400, $s);
        self::assertSame('self_lockout', $b['error']['code']);
    }

    public function testPasswordPolicy(): void
    {
        $this->login(self::ADMIN);
        [$s, $b] = $this->api('POST', '/api/users', ['email' => 'weak@test.local', 'name' => 'Weak', 'role' => 'viewer', 'password' => 'short']);
        self::assertSame(400, $s);
        self::assertSame('password', $b['error']['details'][0]['path']);
    }

    /* ---------- validation ---------- */

    public function testFieldLevelValidation(): void
    {
        $this->login(self::EDITOR);
        [$s, $b] = $this->api('POST', '/api/employees', ['firstName' => '', 'role' => 'x', 'departmentId' => 'web', 'status' => 'dancing']);
        self::assertSame(400, $s);
        $paths = array_column($b['error']['details'], 'path');
        self::assertContains('firstName', $paths);
        self::assertContains('status', $paths);
        [$s] = $this->api('POST', '/api/employees', ['departmentId' => 'nowhere'] + $this->newEmployee());
        self::assertSame(400, $s);
    }

    public function testShotRules(): void
    {
        $this->login(self::EDITOR);
        $shot = ['start' => 0, 'end' => 3, 'roomId' => 'web', 'move' => 'dolly', 'image' => 'x', 'voice' => 'y', 'onScreen' => 'Z'];
        [$s, $b] = $this->api('PUT', '/api/episodes/1/shots', ['shots' => [$shot, ['start' => 2, 'end' => 5] + $shot]]);
        self::assertSame(400, $s);
        self::assertSame('shots.1.start', $b['error']['details'][0]['path']);
        [$s, $b] = $this->api('PUT', '/api/episodes/1/shots', ['shots' => [['roomId' => 'basement'] + $shot]]);
        self::assertSame(400, $s);
        self::assertSame('shots.0.roomId', $b['error']['details'][0]['path']);
        [$s, $ep] = $this->api('PUT', '/api/episodes/2/shots', ['shots' => [$shot]]);
        self::assertSame(200, $s);
        self::assertCount(1, $ep['shots']);
    }

    public function testMalformedIdsAndJson(): void
    {
        $this->login(self::EDITOR);
        [$s] = $this->api('GET', '/api/episodes/1%20OR%201=1');
        self::assertSame(404, $s);
        $this->client->request('POST', '/api/employees', [], [], ['HTTP_X_DEVDHIA' => '1', 'CONTENT_TYPE' => 'application/json'], '{not json');
        self::assertSame(400, $this->client->getResponse()->getStatusCode());
    }

    public function testScreenUpdate(): void
    {
        $this->login(self::EDITOR);
        [$s, $r] = $this->api('PUT', '/api/rooms/web/screen', ['metrics' => [['label' => "Commits aujourd'hui", 'value' => '152']]]);
        self::assertSame(200, $s);
        self::assertSame('152', $r['metrics'][0]['value']);
        [$s] = $this->api('PUT', '/api/rooms/web/screen', ['metrics' => []]);
        self::assertSame(400, $s);
    }

    /* ---------- project requests ---------- */

    public function testPublicLeadIsStoredWithoutAiWhenNotConfigured(): void
    {
        [$s, $b] = $this->api('POST', '/api/leads', $this->lead());
        self::assertSame(201, $s);
        self::assertMatchesRegularExpression('/^DD-\d{5}$/', $b['reference']);
        self::assertArrayNotHasKey('triage', $b);
        $this->login(self::VIEWER);
        [, $leads] = $this->api('GET', '/api/leads');
        self::assertCount(1, $leads);
        self::assertNull($leads[0]['triage']);
    }

    public function testLeadValidationHoneypotAndConsent(): void
    {
        [$s, $b] = $this->api('POST', '/api/leads', ['website' => 'http://spam', 'consent' => false, 'description' => 'court'] + $this->lead());
        self::assertSame(400, $s);
        $paths = array_column($b['error']['details'], 'path');
        self::assertContains('website', $paths);
        self::assertContains('consent', $paths);
        self::assertContains('description', $paths);
    }

    /* ---------- settings & audit ---------- */

    public function testApiKeyIsEncryptedAtRestAndMasked(): void
    {
        $this->login(self::ADMIN);
        $key = 'sk-ant-api03-' . str_repeat('a', 40) . 'WXYZ';
        [$s, $b] = $this->api('PUT', '/api/settings', ['anthropicApiKey' => $key, 'aiModel' => 'claude-opus-5-5']);
        self::assertSame(200, $s);
        self::assertSame('••••WXYZ', $b['anthropicKey']);
        $this->em->clear();
        $row = $this->em->find(Setting::class, 'anthropic_api_key');
        self::assertTrue($row->encrypted);
        self::assertStringNotContainsString('sk-ant', $row->value);
        [$s] = $this->api('PUT', '/api/settings', ['anthropicApiKey' => 'not-a-key', 'aiModel' => 'claude-opus-5-5']);
        self::assertSame(400, $s);
    }

    public function testAuditTrail(): void
    {
        $this->api('POST', '/api/auth/login', ['email' => 'ghost@test.local', 'password' => 'x']);
        $this->login(self::ADMIN);
        $this->api('PUT', '/api/rooms/web/screen', ['metrics' => [['label' => 'A', 'value' => '1']]]);
        [, $a] = $this->api('GET', '/api/audit?limit=200');
        $actions = array_column($a['items'], 'action');
        foreach (['auth.login', 'auth.login_failed', 'room.screen_update'] as $expected) {
            self::assertContains($expected, $actions);
        }
    }

    private function newEmployee(): array
    {
        return ['firstName' => 'Test', 'role' => 'React', 'departmentId' => 'web', 'team' => 'front', 'status' => 'coding', 'statusText' => ''];
    }

    private function lead(): array
    {
        return [
            'name' => 'Sana B.', 'email' => 'sana@client.example', 'company' => 'Client SA', 'projectType' => 'mobile', 'budget' => '30-80k',
            'deadline' => 'juin 2027', 'description' => 'Une application mobile de réservation pour nos 12 salles de sport, avec paiement.',
            'consent' => true, 'website' => '',
        ];
    }
}
