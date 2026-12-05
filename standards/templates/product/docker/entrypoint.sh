#!/usr/bin/env bash
set -euo pipefail

mkdir -p storage/app/public storage/framework/{cache/data,sessions,views} storage/logs bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache

if [[ "${RUN_MIGRATIONS:-false}" == "true" ]]; then
    # SQLite's containing directory must also be writable for its journal.
    if [[ "${DB_CONNECTION:-}" == "sqlite" && "${DB_DATABASE:-}" == "/var/www/html/storage/app/database.sqlite" ]]; then
        runuser -u www-data -- touch "$DB_DATABASE"
    fi

    php artisan migrate --force --no-interaction
    php artisan __PRODUCT_COMMAND__:sync-permissions --no-interaction
fi

php-fpm --nodaemonize &
php_pid=$!
nginx -g 'daemon off;' &
nginx_pid=$!

# Stop the other service when either exits, and forward container shutdown.
stop_services() {
    kill -TERM "$php_pid" "$nginx_pid" 2>/dev/null || true
    wait "$php_pid" "$nginx_pid" 2>/dev/null || true
}
trap stop_services EXIT
trap 'exit 143' TERM
trap 'exit 130' INT
wait -n "$php_pid" "$nginx_pid"
