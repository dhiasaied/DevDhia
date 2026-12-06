<?php

namespace App\EventSubscriber;

use App\Security\JsonAuthHandler;
use App\Service\Ai\AiException;
use Psr\Log\LoggerInterface;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Validator\Exception\ValidationFailedException;

/** Every API error becomes `{ error: { code, message, details? } }`; internals are logged, never leaked. */
final class ExceptionSubscriber implements EventSubscriberInterface
{
    public function __construct(private LoggerInterface $logger) {}

    public static function getSubscribedEvents(): array
    {
        return [KernelEvents::EXCEPTION => ['onException', 0]];
    }

    public function onException(ExceptionEvent $event): void
    {
        if (!str_starts_with($event->getRequest()->getPathInfo(), '/api/')) {
            return;
        }
        $e = $event->getThrowable();

        $validation = $e instanceof ValidationFailedException ? $e : ($e->getPrevious() instanceof ValidationFailedException ? $e->getPrevious() : null);
        if ($validation) {
            $details = [];
            foreach ($validation->getViolations() as $v) {
                $details[] = ['path' => self::path($v->getPropertyPath()), 'message' => (string) $v->getMessage()];
            }
            $event->setResponse(JsonAuthHandler::error(400, 'validation_error', 'Invalid data', $details));
            return;
        }
        if ($e instanceof AiException) {
            $event->setResponse(JsonAuthHandler::error($e->status, $e->errorCode, $e->getMessage()));
            return;
        }
        if ($e instanceof HttpExceptionInterface) {
            $status = $e->getStatusCode();
            $message = match (true) {
                $status === 404 => $e->getMessage() ?: 'Resource not found',
                $status === 400 && str_contains($e->getMessage(), 'JSON') => 'Invalid JSON',
                $status === 415 => 'Content-Type application/json expected',
                $status >= 500 => 'Internal error',
                default => $e->getMessage() ?: 'Invalid request',
            };
            $code = match ($status) { 404 => 'not_found', 403 => 'forbidden', 409 => 'conflict', 429 => 'rate_limited', 503 => 'unavailable', default => 'bad_request' };
            $event->setResponse(JsonAuthHandler::error($status, $code, $message));
            return;
        }
        $this->logger->error('Unhandled API error', ['exception' => $e]);
        $event->setResponse(JsonAuthHandler::error(500, 'internal', 'Internal error'));
    }

    /** "shots[1].end" → "shots.1.end" */
    private static function path(string $p): string
    {
        return trim(preg_replace('/\[(\d+)\]/', '.$1', $p) ?? $p, '.');
    }
}
