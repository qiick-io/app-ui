# Upgrade: clear-first configuration cache

Shared helper for every product's `<app>:upgrade` (fleet conventions F18 / F35, distribution rules). Copy these PHP files into the product; do not require them as a Composer package.

**Design:** never trust a config cache this process did not build. Clear first (no fingerprinting), run the upgrade on files, rebuild caches only when the deploy had them, in fresh children with the same CLI `--env` (when present), propagate exit codes, then `queue:restart`.

| File                                           | Copy to                                                   |
| ---------------------------------------------- | --------------------------------------------------------- |
| `ConfigurationCache.php`                       | `app/Services/Upgrade/ConfigurationCache.php`             |
| `UpgradeCacheWorkflow.php`                     | `app/Services/Upgrade/UpgradeCacheWorkflow.php`           |
| `ChildOutputSanitizer.php`                     | `app/Services/Upgrade/ChildOutputSanitizer.php`           |
| `EnsuresFreshConfigurationForUpgradeTrait.php` | `app/Traits/EnsuresFreshConfigurationForUpgradeTrait.php` |
| `clear-config-cache.php`                       | keep as an operator script, or copy under `scripts/`      |

## Why

Laravel Cloud (and Docker images, Forge scripts with `optimize`) caches configuration during the build, before deploy commands run. Fingerprinting that cache across `.env` selection, dotenv loading order and injected process variables kept failing edge cases. Clearing first removes that class of bugs: the upgrade always runs against this release's files; caches are rebuilt only when the deploy was already serving them.

Found on Excubia production, 2026-11-27; simplified in app-ui #301 after Laravel 13.43.0 fixture reviews.

## Adopt in a product

1. Copy the four PHP classes above (keep the namespaces).
2. On the upgrade command: compose `EnsuresFreshConfigurationForUpgradeTrait`, implement `upgradeCommandName()` and `upgradeRerunOptionNames()`, and wire:

    ```php
    // After --sync-upstream (code final), before migrate / package :check:
    if (($exitCode = $this->beginUpgradeWithFreshConfiguration()) !== null) {
        return $exitCode;
    }

    // … migrate, seeders, package :check commands …
    $this->call('optimize:clear');

    // Rebuild only when this worker replaced a cached boot. On success, continue
    // so queue:restart and the product success tail still run.
    if (($exitCode = $this->finishUpgradeConfigurationCache()) !== self::SUCCESS) {
        return $exitCode;
    }

    $this->call('queue:restart');
    $this->info('Automated subset done. …');

    return self::SUCCESS;
    ```

3. Cover with Pest (and copy or mirror `standards/php/upgrade/tests/behaviour.php`): no cache continues in-process without rebuild; cached boot clears, re-runs in a fresh worker with the same explicit `--env` only, rebuilds with that same rule, preserves child / `view:cache` exit codes, allowlists child output, then reaches `queue:restart`.

## Pre-bootstrap recovery

If Artisan cannot boot because of a stale cache (F1), prefer `php clear-config-cache.php` (or delete `bootstrap/cache/config.php`) before re-running upgrade. `APP_CONFIG_CACHE` pointing at a non-existent path is only a **temporary bypass** — clear or rebuild the real cache path before normal service.

## Package `:check` (F2)

Data-dependent `:check` failures must print the exact fix command; `UPGRADING.md` lists the pre-deploy clean-up. Child upgrade output only allowlists intentional operator / repair lines (see `ChildOutputSanitizer`).
