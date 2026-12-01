<?php

namespace App\Tests;

use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Tools\SchemaTool;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\Console\Input\ArrayInput;
use Symfony\Component\Console\Output\NullOutput;

/** Fresh SQLite schema + DevDhia seed + 3 users (admin, editor, viewer) for every test. */
abstract class ApiTestCase extends WebTestCase
{
    public const ADMIN = ['email' => 'admin@test.local', 'password' => 'Admin-Password-1'];
    public const EDITOR = ['email' => 'editor@test.local', 'password' => 'Editor-Password-1'];
    public const VIEWER = ['email' => 'viewer@test.local', 'password' => 'Viewer-Password-1'];

    protected KernelBrowser $client;
    protected EntityManagerInterface $em;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $this->client->disableReboot(); // keep the session and the FakeAiClient between requests
        $container = static::getContainer();
        $this->em = $container->get(EntityManagerInterface::class);
        $tool = new SchemaTool($this->em);
        $meta = $this->em->getMetadataFactory()->getAllMetadata();
        $tool->dropSchema($meta);
        $tool->createSchema($meta);

        $app = new Application(static::$kernel);
        $app->setAutoExit(false);
        $app->run(new ArrayInput(['command' => 'app:install', '--quiet' => true]), new NullOutput());
        $hasher = $container->get('security.user_password_hasher');
        foreach ([[self::ADMIN, 'admin'], [self::EDITOR, 'editor'], [self::VIEWER, 'viewer']] as [$u, $role]) {
            $user = $this->em->getRepository(User::class)->findOneBy(['email' => $u['email']]) ?? new User($u['email'], ucfirst($role), $role);
            $user->setRole($role);
            $user->setPassword($hasher->hashPassword($user, $u['password']));
            $this->em->persist($user);
        }
        $this->em->flush();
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

    protected function login(array $who): void
    {
        [$status, $body] = $this->api('POST', '/api/auth/login', $who);
        self::assertSame(200, $status, json_encode($body));
    }

    protected function logout(): void
    {
        $this->api('POST', '/api/auth/logout');
        $this->client->getCookieJar()->clear();
    }
}
