<?php

namespace App\Mailer;

use Symfony\Component\DependencyInjection\Attribute\AutoconfigureTag;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Mailer\Exception\UnsupportedSchemeException;
use Symfony\Component\Mailer\SentMessage;
use Symfony\Component\Mailer\Transport\AbstractTransport;
use Symfony\Component\Mailer\Transport\Dsn;
use Symfony\Component\Mailer\Transport\TransportFactoryInterface;
use Symfony\Component\Mailer\Transport\TransportInterface;

/**
 * Development-only mailer transport (`MAILER_DSN=file://default`): every e-mail is written to
 * var/mail/<date>-<id>.eml instead of being sent, so it can be opened in any mail client.
 */
#[AutoconfigureTag('mailer.transport_factory')]
final class FileTransportFactory implements TransportFactoryInterface
{
    public function __construct(#[Autowire('%kernel.project_dir%/var/mail')] private string $dir) {}

    public function create(Dsn $dsn): TransportInterface
    {
        if ($dsn->getScheme() !== 'file') {
            throw new UnsupportedSchemeException($dsn, 'file', ['file']);
        }
        $dir = $this->dir;
        return new class ($dir) extends AbstractTransport {
            public function __construct(private string $dir)
            {
                parent::__construct();
            }

            protected function doSend(SentMessage $message): void
            {
                if (!is_dir($this->dir)) {
                    mkdir($this->dir, 0775, true);
                }
                $name = date('Ymd-His') . '-' . bin2hex(random_bytes(4)) . '.eml';
                file_put_contents($this->dir . '/' . $name, $message->toString());
            }

            public function __toString(): string
            {
                return 'file://' . $this->dir;
            }
        };
    }

    public function supports(Dsn $dsn): bool
    {
        return $dsn->getScheme() === 'file';
    }
}
