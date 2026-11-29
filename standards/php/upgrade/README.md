# Upgrade: clear-first configuration cache

Shared helper for every product's `<app>:upgrade` (fleet conventions F18 / F35, distribution rules). Copy these PHP files into the product; do not require them as a Composer package.

**Design:** never trust a config cache this process did not build. Clear first (no fingerprinting), re-check immediately before migrate, rebuild caches only when the deploy had them, pin every child to this process's resolved environment, never relay child stdout/stderr (step name + exit + log path only), propagate exit codes, then `queue:restart`.

| File                                           | Copy to                                                   |
| ---------------------------------------------- | --------------------------------------------------------- |
| `ConfigurationCache.php`                       | `app/Services/Upgrade/ConfigurationCache.php`             |
| `UpgradeCacheWorkflow.php`                     | `app/Services/Upgrade/UpgradeCacheWorkflow.php`           |
| `EnsuresFreshConfigurationForUpgradeTrait.php` | `app/Traits/EnsuresFreshConfigurationForUpgradeTrait.php` |
| `clear-config-cache.php`                       | keep as an operator script, or copy under `scripts/`      |

## Why

Laravel Cloud (and Docker images, Forge scripts with `optimize`) caches configuration during the build, before deploy commands run. Fingerprinting that cache across `.env` selection, dotenv loading order and injected process variables kept failing edge cases. Clearing first removes that class of bugs; pinning `--env` to the resolved environment keeps nested recache children on the same database target; dropping child-output relay removes the SQL-binding leak class.

Found on Excubia production, 2026-11-27; clear-first redesign in app-ui #301 after Laravel 13.43.0 fixture reviews.

## Adopt in a product

1. Copy the three PHP classes above (keep the namespaces). Do **not** copy a child-output sanitizer.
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

3. Cover with Pest (and copy or mirror `standards/php/upgrade/tests/behaviour.php`): worker refuses a recreated cache before migrate; children always get `--env=<pinned>`; recache refuses an environment mismatch; child steps print only name/exit/log path; handle wiring rejects migrate-before-guard and unreachable `queue:restart`.

## Pre-bootstrap recovery

If Artisan cannot boot because of a stale cache (F1), prefer `php clear-config-cache.php` (or delete `bootstrap/cache/config.php`) before re-running upgrade. `APP_CONFIG_CACHE` pointing at a non-existent path is only a **temporary bypass** — clear or rebuild the real cache path before normal service.

## Package `:check` (F2)

Data-dependent `:check` failures must print the exact fix command; `UPGRADING.md` lists the pre-deploy clean-up. When those checks run inside a Process child of upgrade, open the printed child log path — deploy console never relays raw child stdout/stderr.
