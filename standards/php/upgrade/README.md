# Upgrade: configuration cache fingerprint

Shared helper for every product's `<app>:upgrade` (fleet conventions F18 / F35, distribution rules). Copy these PHP files into the product; do not require them as a Composer package.

| File                                      | Copy to                                                    |
| ----------------------------------------- | ---------------------------------------------------------- |
| `ConfigFingerprintService.php`            | `app/Services/Upgrade/ConfigFingerprintService.php`        |
| `StaleConfigurationCacheRecovery.php`     | `app/Services/Upgrade/StaleConfigurationCacheRecovery.php` |
| `HandlesStaleConfigurationCacheTrait.php` | `app/Traits/HandlesStaleConfigurationCacheTrait.php`       |
| `clear-config-cache.php`                  | keep as an operator script, or copy under `scripts/`       |

## Why

Laravel Cloud (and Docker images, Forge scripts with `optimize`) caches the configuration of the **new** release during the build, before the deploy commands run. An upgrade that refuses any cached configuration as "from the previous release" fails every deploy. A fingerprint of every `config/**/*.php` file, `composer.lock`, the application **base path**, and `.env` (when present) tells a cache of this release and deploy context from a stale one; a stale cache is cleared and the upgrade re-runs in a **fresh process** (an in-process reload misses package defaults). Recaching after recovery also runs in a fresh process. The deploy never fails for a recoverable cache state.

Found on Excubia production, 2026-11-27; fixed first in excubia-app (#560); hardened in app-ui #301 after a Laravel 13.43.0 fixture review.

## Adopt in a product

1. Copy the three PHP classes above (keep the namespaces).
2. In `config/<app>.php` (create the file if the product has none), add:

    ```php
    use App\Services\Upgrade\ConfigFingerprintService;

    return [
        // The release and deploy context this configuration was loaded (and so cached) from.
        'config_fingerprint' => ConfigFingerprintService::current(),
        // …
    ];
    ```

3. On the upgrade command class: `use HandlesStaleConfigurationCacheTrait;`, implement the three abstract methods, and **after** any `--sync-upstream` merge (code final) and **before** migrate / package `:check` calls:

    ```php
    if ($this->isConfigurationCachedByPreviousRelease()) {
        return $this->rerunWithoutStaleConfiguration();
    }

    $wasConfigurationCached = $this->laravel->configurationIsCached();
    // … migrate, seeders, package :check commands …
    $this->call('optimize:clear');

    // Matching build cache: retained through migrate/checks, then rebuilt on this
    // filesystem. Laravel Cloud discards deploy-time filesystem writes into the
    // running app image — the build step must produce the cache that will ship.
    if ($wasConfigurationCached) {
        $this->call('optimize');
    }
    ```

4. Cover the cache states in a Pest feature test (stub cache commands, `Process::fake()` the rerun): this-release cache kept; stale cache cleared and rerun with `--env`; failed rerun preserves the child exit code; ineffective clear / recovery marker fails finitely; no cache skips the special recovery (the normal `optimize:clear` still runs). See excubia-app `tests/Feature/Console/UpgradeCommandTest.php` and `standards/php/upgrade/tests/behaviour.php`.

## Pre-bootstrap recovery

Package F1 boot validation can fail **before** `handle()` when the stale cache is loaded. The upgrade trait never runs in that case. Operator fallback:

1. `php clear-config-cache.php` (this directory) or delete `bootstrap/cache/config.php`, then re-run `<app>:upgrade`; or
2. `APP_CONFIG_CACHE=/tmp/qiick-absent-config-cache.php php artisan <app>:upgrade --force` so Laravel does not load the stale file.

Do not rely on the upgrade command alone when Artisan cannot boot.

## Package `:check` (F2)

A `:check` failure that comes from **existing data** (not missing config) must print the exact fix the operator runs before re-deploying, and that version's `UPGRADING.md` section must list the same clean-up to run **before** deploying the release that adds the check. Products run every package `:check` from `<app>:upgrade` on a configuration that matches the release (after the fingerprint step above). The static F2 check only discovers that the command is registered.
