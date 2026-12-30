# Upgrade: clear-first configuration cache

Shared helper for every product's `<app>:upgrade` (fleet conventions F18 / F35, distribution rules). Copy these PHP files into the product; do not require them as a Composer package.

**Design:** never trust a config cache this process did not build. Clear first (no fingerprinting), re-check immediately before migrate, run upgrade steps, then `queue:restart`. **Do not rebuild** `config:cache` (or route/event/view caches) inside upgrade — leave that to the deploy pipeline's own `optimize` / `config:cache` step, and only when that step runs with a real process `APP_ENV` (see below). Target environment is CLI `--env` or process `APP_ENV` only. Child Artisan steps print only the step name and exit status.

| File                                           | Copy to                                                   |
| ---------------------------------------------- | --------------------------------------------------------- |
| `ConfigurationCache.php`                       | `app/Services/Upgrade/ConfigurationCache.php`             |
| `UpgradeCacheWorkflow.php`                     | `app/Services/Upgrade/UpgradeCacheWorkflow.php`           |
| `EnsuresFreshConfigurationForUpgradeTrait.php` | `app/Traits/EnsuresFreshConfigurationForUpgradeTrait.php` |
| `clear-config-cache.php`                       | keep as an operator script, or copy under `scripts/`      |

## Why

Laravel Cloud (and Docker images, Forge scripts with `optimize`) caches configuration during the build, before deploy commands run. Rebuilding the cache inside upgrade kept selecting the wrong dotenv / database (dotenv-only `APP_ENV`, nested `config:cache` bootstrap). Clearing first and leaving rebuild to the pipeline removes that class of bugs.

Found on Excubia production, 2026-11-27; clear-first redesign in app-ui #301 after Laravel 13.43.0 fixture reviews.

## Adopt in a product

1. Copy the three PHP classes above (keep the namespaces).
2. On the upgrade command: compose `EnsuresFreshConfigurationForUpgradeTrait`, implement `upgradeCommandName()` and `upgradeRerunOptionNames()`, and wire:

    ```php
    // After --sync-upstream (code final), before migrate / package :check:
    if (($exitCode = $this->beginUpgradeWithFreshConfiguration()) !== null) {
        return $exitCode;
    }

    // … migrate, seeders, package :check commands …
    $this->call('optimize:clear');

    $this->call('queue:restart');
    $this->info('Automated subset done. …');

    return self::SUCCESS;
    ```

3. In the **deploy pipeline** (not in `<app>:upgrade`), run `php artisan config:cache` / `optimize` only when the cache will match production boots:
    - Export `APP_ENV` in the **process environment** (platform env vars, as Laravel Cloud does) before `config:cache`. Do not rely on `APP_ENV` existing only inside `.env` — Laravel may then load `.env.production` during caching and bake the wrong database into the cache.
    - Keep that same process `APP_ENV` (or `--env=`) for build, cache, and runtime.
    - After caching, verify the effective target (`php artisan about` / `php artisan env`, or a known per-environment config value).
    - If you cannot match those inputs, leave the app **uncached** rather than shipping a wrong cache.
4. Cover with Pest (and copy or mirror `standards/php/upgrade/tests/behaviour.php`): clear-then-migrate-then-queue:restart; no `config:cache` inside upgrade; process/CLI target wins over cached env.

## Pre-bootstrap recovery

If Artisan cannot boot because of a stale cache (F1), prefer `php clear-config-cache.php` (or delete `bootstrap/cache/config.php`) before re-running upgrade. `APP_CONFIG_CACHE` pointing at a non-existent path is only a **temporary bypass** — clear or rebuild the real cache path before normal service.

## Package `:check` (F2)

Run each package `:check` after migrating so it can validate the live schema. Schema and data-dependent failures must print the exact fix command when one is available; `UPGRADING.md` lists the pre-deploy clean-up. When those checks run inside a Process child of upgrade, only the step exit status reaches the deploy console — re-run the failing Artisan command directly for the full F2 message.
