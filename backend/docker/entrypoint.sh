#!/bin/sh
set -e
# The API container migrates and seeds (idempotent); workers set RUN_MIGRATIONS=0 to avoid racing it.
if [ "${RUN_MIGRATIONS:-1}" = "1" ]; then
  php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration
  php bin/console messenger:setup-transports --no-interaction
  php bin/console app:install --no-interaction
fi
exec "$@"
