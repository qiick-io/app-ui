# Deploy, upgrade and rollback

Commands in order, and what success looks like after each one (fleet convention F30).

## Deploy or upgrade

1. Back up first (`backup.md`): the database and `.env`.
2. Put the new release in place (`git checkout vX.Y.Z` or the new image) and install its dependencies (`composer install --no-dev --optimize-autoloader`).
3. Run the upgrade command: `php artisan <app>:upgrade --force` (migrations, package checks, queue restart). Success is a **zero exit status** (product output varies, for example "Automated subset done"). The upgrade **clears** any on-disk config cache, runs against this release's files, then restarts the queue — it does **not** run `config:cache`. Rebuild the configuration cache in the **deploy pipeline** (the same `optimize` / `config:cache` step the build already uses), so the cache is written under the same environment inputs as production boots. Laravel Cloud does not persist deploy-time cache writes into the running app, so the build must still produce the cache that will ship. If Artisan fails to boot on a stale cache before the command runs, **prefer deleting** `bootstrap/cache/config.php` (or `clear-config-cache.php`) and retry. `APP_CONFIG_CACHE` pointing at a non-existent path is only a temporary bypass: clear or rebuild the real cache path before normal service, or the next ordinary boot fails again.
4. Check `GET /health/ready` (`200`) and `php artisan excubia:check` (no new failure), then sign in.

## Rollback

- **Code only** (the new release broke something, its migrations were expand-only, F21): put the previous release back, `composer install`, `php artisan optimize:clear`, `php artisan queue:restart`. The schema stays; the previous release works with it.
- **Code and data** (a migration damaged data, or the release contracted a column): put the app in maintenance mode (`php artisan down`), restore the backup taken in step 1 (`backup.md`), put the previous release back, `php artisan up`.

Write down what happened in `incident.md`.
