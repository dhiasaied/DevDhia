<?php

namespace App\Session;

use Doctrine\DBAL\Connection;
use Symfony\Component\HttpFoundation\Session\Storage\Handler\PdoSessionHandler;

/** Stores sessions in the application database (table `sessions`), so several API instances share them. */
class DbSessionHandler extends PdoSessionHandler
{
    public function __construct(Connection $connection)
    {
        parent::__construct($connection->getNativeConnection(), ['db_table' => 'sessions', 'lock_mode' => self::LOCK_NONE]);
    }
}
