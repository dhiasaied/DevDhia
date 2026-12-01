<?php

namespace App\Security;

use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Http\Authorization\AccessDeniedHandlerInterface;
use Symfony\Component\Security\Http\EntryPoint\AuthenticationEntryPointInterface;

/** 401 / 403 as JSON instead of redirects. */
final class JsonEntryPoint implements AuthenticationEntryPointInterface, AccessDeniedHandlerInterface
{
    public function start(Request $request, ?AuthenticationException $authException = null): Response
    {
        return JsonAuthHandler::error(401, 'unauthorized', 'Authentification requise');
    }

    public function handle(Request $request, AccessDeniedException $accessDeniedException): ?Response
    {
        return JsonAuthHandler::error(403, 'forbidden', 'Accès refusé');
    }
}
