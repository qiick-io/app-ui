# syntax=docker/dockerfile:1
FROM node:26-bookworm-slim@sha256:c54438ba7af5c051f986abcbd084d07111a0c442343f3c27941806a4dddcb57c AS node
FROM composer:2@sha256:5b2137f112f939a92788ceb5e55f54859d9dbf467a44037cf7760bdda949f365 AS composer

FROM php:8.4-fpm-bookworm@sha256:54ce0ded7582385bf6b522aff920d2eff5ec60da9476d8c52ce6aa69c9c5c7cb AS php
WORKDIR /var/www/html
RUN apt-get update && apt-get install -y --no-install-recommends \
    libicu-dev libpq-dev libzip-dev nginx unzip \
    && docker-php-ext-install bcmath intl opcache pcntl pdo_mysql pdo_pgsql zip \
    && rm -rf /var/lib/apt/lists/*

FROM php AS build
COPY --from=composer /usr/bin/composer /usr/local/bin/composer
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/npm
RUN ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm
ENV COMPOSER_ALLOW_SUPERUSER=1
COPY . .
RUN composer install --no-dev --no-scripts --prefer-dist --no-interaction --optimize-autoloader \
    && php artisan package:discover \
    && npm ci \
    && npm run build \
    && rm -rf node_modules

FROM php AS production
COPY --from=build /var/www/html /var/www/html
COPY docker/nginx/default.conf /etc/nginx/sites-available/default
COPY --chmod=755 docker/entrypoint.sh /usr/local/bin/qiick-entrypoint
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD php -r 'exit(@file_get_contents("http://127.0.0.1:8080/health/live") === false ? 1 : 0);'
ENTRYPOINT ["qiick-entrypoint"]
