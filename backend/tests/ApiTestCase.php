<?php

namespace App\Tests;

use App\Entity\User;
use App\Security\TwoFactor;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Tools\SchemaTool;
use OTPHP\TOTP;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\Console\Input\ArrayInput;
use Symfony\Component\Console\Output\BufferedOutput;

/**
 * Fresh SQLite schema + DevDhia seed + 3 users for every test. The admin has two-factor authentication
 * enabled (required for administrators); login() computes the TOTP code like an authenticator app would.
 */
abstract class ApiTestCase extends WebTestCase
{
    public const ADMIN = ['email' => 'admin@test.local', 'password' => 'Admin-Password-1'];
    public const EDITOR = ['email' => 'editor@test.local', 'password' => 'Editor-Password-1'];
    public const VIEWER = ['email' => 'viewer@test.local', 'password' => 'Viewer-Password-1'];
    /** shared test TOTP secret of the admin */
    public const ADMIN_TOTP = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
    public const CAPTCHA_OK = 'ok-token';

    protected KernelBrowser $client;
    protected EntityManagerInterface $em;
    private int $otpStep = 0;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $this->client->disableReboot(); // keep the session, the fakes and the mailer logger between requests
        $container = static::getContainer();
        $this->em = $container->get(EntityManagerInterface::class);
        $tool = new SchemaTool($this->em);
        $meta = $this->em->getMetadataFactory()->getAllMetadata();
        $tool->dropSchema($meta);
        $tool->createSchema($meta);

        $container->get('cache.analytics')->clear();
        $this->console('app:install');
        $hasher = $container->get('security.user_password_hasher');
        foreach ([[self::ADMIN, 'admin'], [self::EDITOR, 'editor'], [self::VIEWER, 'viewer']] as [$u, $role]) {
            $user = new User($u['email'], ucfirst($role), $role);
            $user->setPassword($hasher->hashPassword($user, $u['password']));
            if ($role === 'admin') {
                $container->get(TwoFactor::class)->enable($user, self::ADMIN_TOTP, 0);
            }
            $this->em->persist($user);
        }
        // the seeded first admin (admin@devdhia.local) is not used by the tests
        $this->em->flush();
    }

    protected function console(string $command, array $args = []): string
    {
        $app = new Application(static::$kernel);
        $app->setAutoExit(false);
        $out = new BufferedOutput();
        $previous = getenv('SHELL_VERBOSITY');
        putenv('SHELL_VERBOSITY=0'); // phpunit.dist.xml silences commands; we want their output
        $_ENV['SHELL_VERBOSITY'] = $_SERVER['SHELL_VERBOSITY'] = 0;
        try {
            $app->run(new ArrayInput(['command' => $command] + $args), $out);
        } finally {
            putenv('SHELL_VERBOSITY=' . ($previous === false ? '-1' : $previous));
            $_ENV['SHELL_VERBOSITY'] = $_SERVER['SHELL_VERBOSITY'] = $previous === false ? -1 : (int) $previous;
        }
        return $out->fetch();
    }

    /** JSON request with the CSRF header; returns [status, decoded body]. */
    protected function api(string $method, string $url, ?array $body = null, array $headers = []): array
    {
        $server = ['HTTP_X_DEVDHIA' => '1', 'CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json'];
        foreach ($headers as $k => $v) {
            $server['HTTP_' . strtoupper(str_replace('-', '_', $k))] = $v;
        }
        $this->client->request($method, $url, [], [], $server, $body === null ? null : json_encode($body));
        $res = $this->client->getResponse();
        return [$res->getStatusCode(), json_decode((string) $res->getContent(), true)];
    }

    /** A fresh, never-used TOTP code for the admin (each test login uses a later time step). */
    protected function adminOtp(): string
    {
        $this->otpStep = max($this->otpStep + 1, intdiv(time(), 30) - 1);
        return TOTP::createFromSecret(self::ADMIN_TOTP)->at(min($this->otpStep, intdiv(time(), 30) + 1) * 30);
    }

    protected function login(array $who): void
    {
        $body = $who;
        if ($who['email'] === self::ADMIN['email']) {
            $body['otp'] = $this->adminOtp();
        }
        [$status, $res] = $this->api('POST', '/api/auth/login', $body);
        self::assertSame(200, $status, json_encode($res));
    }

    protected function logout(): void
    {
        $this->api('POST', '/api/auth/logout');
        $this->client->getCookieJar()->clear();
    }

    protected function lead(array $override = []): array
    {
        return $override + [
            'name' => 'Sana B.', 'email' => 'sana@client.example', 'company' => 'Client SA', 'projectType' => 'mobile', 'budget' => '30-80k',
            'deadline' => 'June 2027', 'description' => 'A mobile booking app for our 12 gyms, with online payment and notifications.',
            'consent' => true, 'website' => '', 'captcha' => self::CAPTCHA_OK,
        ];
    }

    protected function setAnthropicKey(): void
    {
        $this->login(self::ADMIN);
        [$s] = $this->api('PUT', '/api/settings', ['anthropicApiKey' => 'sk-ant-api03-' . str_repeat('b', 40), 'aiModel' => 'claude-opus-5-5', 'dailyBudgetUsd' => 5, 'assistantEnabled' => true, 'assistantDailyMessages' => 300, 'leadRetentionMonths' => 24]);
        self::assertSame(200, $s);
        $this->logout();
    }

    protected function fakeAi(): FakeAiClient
    {
        return static::getContainer()->get(FakeAiClient::class);
    }
}
