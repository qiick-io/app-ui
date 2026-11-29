<?php

declare(strict_types=1);

namespace App\Traits;

use App\Services\Upgrade\ConfigFingerprintService;
use Illuminate\Support\Facades\Process;

/**
 * Shared `<app>:upgrade` helper: keep a configuration cache this release built, clear one
 * left by a previous release, and re-run the upgrade in a fresh process so every package's
 * merged defaults load. Never fail a deploy for a recoverable cache state.
 *
 * Found on Excubia production (Laravel Cloud), 2026-11-27: the build step caches the new
 * release's config before deploy commands run; treating any cache as stale broke every
 * deploy. An in-process reload after `config:clear` misses package defaults, so the rerun
 * must be a new process.
 *
 * Copy from qiick-io/app-ui `standards/php/upgrade/` (see README.md there). Reference:
 * excubia-app `app/Console/Commands/UpgradeCommand.php`.
 *
 * @mixin \Illuminate\Console\Command
 */
trait HandlesStaleConfigurationCacheTrait
{
    /**
     * Config key that stores the fingerprint when the configuration is loaded
     * (for example `excubia.config_fingerprint`).
     */
    abstract protected function configurationFingerprintConfigKey(): string;

    /**
     * Artisan name of this upgrade command (for example `excubia:upgrade`).
     */
    abstract protected function upgradeCommandName(): string;

    /**
     * Boolean option names to forward when re-running after clearing a stale cache
     * (for example `force`, `no-migrate`, `no-permissions`).
     *
     * @return list<string>
     */
    abstract protected function upgradeRerunOptionNames(): array;

    /**
     * Whether the configuration this process booted with was cached by a previous release:
     * its fingerprint differs from this release's files. A cache this release's build step
     * wrote matches and is kept.
     */
    protected function isConfigurationCachedByPreviousRelease(): bool
    {
        return $this->laravel->configurationIsCached()
            && config($this->configurationFingerprintConfigKey()) !== ConfigFingerprintService::current();
    }

    /**
     * Clears the stale cache and runs the rest of the upgrade in a new process, which boots
     * from this release's files with every package's defaults, then caches again. Never fails
     * the deploy for the cache itself; fails only when the rerun fails.
     *
     * Side effects: `config:clear`, a child `php artisan <app>:upgrade` process, and
     * `optimize` when the child succeeds.
     */
    protected function rerunWithoutStaleConfiguration(): int
    {
        $this->warn('The configuration was cached by a previous release: clearing it and running the upgrade on this release\'s configuration.');
        $this->callSilently('config:clear');

        $command = [PHP_BINARY, 'artisan', $this->upgradeCommandName(), '--no-interaction'];

        foreach ($this->upgradeRerunOptionNames() as $option) {
            if ($this->option($option)) {
                $command[] = '--'.$option;
            }
        }

        $result = Process::path(base_path())->forever()->run(
            $command,
            fn (string $type, string $output) => $this->output->write($output),
        );

        if (! $result->successful()) {
            return self::FAILURE;
        }

        $this->info('Caching the configuration, routes, events and views again…');
        $this->call('optimize');

        return self::SUCCESS;
    }
}
