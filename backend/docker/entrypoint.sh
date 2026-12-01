#!/bin/sh
set -e
# migrations are idempotent; app:install seeds once and creates the first admin if there is none
php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration
php bin/console app:install --no-interaction
exec "$@"
