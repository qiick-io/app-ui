# Upgrade: configuration cache fingerprint

Shared helper for every product's `<app>:upgrade` (fleet convention F18, distribution rules). Copy these two PHP files into the product; do not require them as a Composer package.

## Why

Laravel Cloud (and Docker images, Forge scripts with `optimize`) caches the configuration of the **new** release during the build, before the deploy commands run. An upgrade that refuses any cached configuration as "from the previous release" fails every deploy. A fingerprint of `config/*.php` + `composer.lock` tells a cache of this release from a stale one; a stale cache is cleared and the upgrade re-runs in a **fresh process** (an in-process reload misses package defaults). The deploy never fails for a recoverable cache state.

Found on Excubia production, 2026-11-27; fixed first in excubia-app (#560).

## Adopt in a product

1. Copy `ConfigFingerprintService.php` to `app/Services/Upgrade/ConfigFingerprintService.php` (keep the namespace).
2. Copy `HandlesStaleConfigurationCacheTrait.php` to `app/Traits/HandlesStaleConfigurationCacheTrait.php`.
3. In `config/<app>.php` (create the file if the product has none), add:

    ```php
    use App\Services\Upgrade\ConfigFingerprintService;

    return [
        // The release this configuration was loaded (and so cached) from.
        'config_fingerprint' => ConfigFingerprintService::current(),
        // …
    ];
    ```

4. On the upgrade command class: `use HandlesStaleConfigurationCacheTrait;`, implement the three abstract methods, and **after** any `--sync-upstream` merge (code final) and **before** migrate / package `:check` calls:

    ```php
    if ($this->isConfigurationCachedByPreviousRelease()) {
        return $this->rerunWithoutStaleConfiguration();
    }

    $wasConfigurationCached = $this->laravel->configurationIsCached();
    // … migrate, seeders, package :check commands …
    $this->call('optimize:clear');

    if ($wasConfigurationCached) {
        $this->call('optimize');
    }
    ```

5. Cover the four cache states in a Pest feature test (stub `optimize`, `Process::fake()` the rerun): this-release cache kept; stale cache cleared and rerun; failed rerun fails the upgrade; no cache neither clears nor re-caches. See excubia-app `tests/Feature/Console/UpgradeCommandTest.php`.

## Package `:check` (F2)

A `:check` failure that comes from **existing data** (not missing config) must print the exact fix the operator runs before re-deploying, and that version's `UPGRADING.md` section must list the same clean-up to run **before** deploying the release that adds the check. Products run every package `:check` from `<app>:upgrade` on a configuration that matches the release (after the fingerprint step above).
