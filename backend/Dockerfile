# DevDhia API — Symfony 7.4 on PHP-FPM 8.3 (PostgreSQL); pg_dump for app:backup
FROM php:8.3-fpm-alpine AS base
RUN apk add --no-cache icu-libs libpq libsodium postgresql17-client \
 && apk add --no-cache --virtual .build $PHPIZE_DEPS icu-dev postgresql-dev libsodium-dev \
 && docker-php-ext-install -j"$(nproc)" intl pdo_pgsql opcache \
 && apk del .build
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
COPY docker/php.ini /usr/local/etc/php/conf.d/zz-devdhia.ini
WORKDIR /app

FROM base AS build
ENV APP_ENV=prod COMPOSER_ALLOW_SUPERUSER=1
COPY composer.json composer.lock symfony.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-progress
COPY . .
RUN rm -f .env.local .env.e2e && composer dump-autoload --classmap-authoritative --no-dev \
 && composer dump-env prod && APP_SECRET=build APP_ENCRYPTION_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= php bin/console cache:warmup

FROM base
ENV APP_ENV=prod
COPY --from=build --chown=www-data:www-data /app /app
COPY docker/entrypoint.sh /usr/local/bin/devdhia-entrypoint
RUN chmod +x /usr/local/bin/devdhia-entrypoint && rm -rf /app/tests /app/var/data_*.db
USER www-data
EXPOSE 9000
HEALTHCHECK --interval=30s --timeout=5s CMD php -r 'exit(@fsockopen("127.0.0.1", 9000) ? 0 : 1);'
ENTRYPOINT ["devdhia-entrypoint"]
CMD ["php-fpm"]
