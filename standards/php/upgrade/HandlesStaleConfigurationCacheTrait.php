<?php

declare(strict_types=1);

namespace App\Traits;

use App\Services\Upgrade\ConfigFingerprintService;
use App\Services\Upgrade\StaleConfigurationCacheRecovery;
use Illuminate\Support\Facades\Process;

/**
 * Shared `<app>:upgrade` helper: keep a configuration cache this release built, clear one
 * left by a previous release (or a moved / re-env'd deploy), and re-run the upgrade in a
 * fresh process so every package's merged defaults load. Never fail a deploy for a
 * recoverable cache state; never recurse when the clear is ineffective.
 *
 * Matching-cache and recovery paths both rebuild caches through
 * {@see recacheConfigurationInFreshProcess()} — never stock in-process `optimize`, which
 * masks subcommand failures.
 *
 * Copy from qiick-io/app-ui `standards/php/upgrade/` (see README.md there).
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
     * (for example `force`, `no-migrate`, `no-permissions`). Do not list `--sync-upstream`
     * or other flags the parent already applied.
     *
     * @return list<string>
     */
    abstract protected function upgradeRerunOptionNames(): array;

    /**
     * Whether the configuration this process booted with was cached for a different release
     * or deploy context (fingerprint differs for the **selected** environment, its env files
     * and injected process variables). A cache this release's build step wrote for the same
     * environment and inputs matches and is kept.
     */
    protected function isConfigurationCachedByPreviousRelease(): bool
    {
        if (! $this->laravel->configurationIsCached()) {
            return false;
        }

        $cachedFingerprint = config($this->configurationFingerprintConfigKey());

        return ! is_string($cachedFingerprint)
            || ! ConfigFingerprintService::matches(
                $cachedFingerprint,
                null,
                $this->selectedUpgradeEnvironmentName(),
            );
    }

    /**
     * Environment name selected for this upgrade (`--env` when present, otherwise the app env).
     */
    protected function selectedUpgradeEnvironmentName(): string
    {
        if ($this->input->hasParameterOption('--env', true)) {
            $environment = $this->input->getParameterOption('--env', null, true);

            if (is_string($environment) && $environment !== '') {
                return $environment;
            }
        }

        return ConfigFingerprintService::environmentIdentity();
    }

    /**
     * Clears the stale cache, verifies it is gone, runs the upgrade in a new process (with
     * `--env` and the product's boolean flags), then re-caches in another fresh process.
     * Fails finitely when already recovering, when the clear is ineffective, or when the
     * child / recache fails — never because the cache itself was stale.
     *
     * Side effects: deletes the config cache file, a child `php artisan <app>:upgrade`, and
     * fresh `config|route|event|view:cache` processes when the child succeeds.
     */
    protected function rerunWithoutStaleConfiguration(): int
    {
        if (StaleConfigurationCacheRecovery::isRecoveryAttempt()) {
            $this->error('The configuration cache is still stale after a recovery attempt; refusing to recurse. Prefer `php clear-config-cache.php` (or delete bootstrap/cache/config.php), then re-run. APP_CONFIG_CACHE is only a temporary bypass: clear or rebuild the real cache path before normal service.');

            return self::FAILURE;
        }

        $this->warn('The configuration was cached by a previous release or deploy context: clearing it and running the upgrade on this release\'s configuration.');

        $cachedConfigurationPath = $this->laravel->getCachedConfigPath();
        $this->callSilently('config:clear');

        if (! ConfigFingerprintService::purgeCachedConfiguration($cachedConfigurationPath)) {
            $this->error('Could not remove the configuration cache at '.$cachedConfigurationPath.'; delete it by hand (prefer clear-config-cache.php) and re-run. APP_CONFIG_CACHE alone leaves the original file in place.');

            return self::FAILURE;
        }

        if (! StaleConfigurationCacheRecovery::configurationCacheIsAbsent($cachedConfigurationPath)) {
            $this->error('The configuration cache is still present at '.$cachedConfigurationPath.' after clearing; refusing to start another upgrade process.');

            return self::FAILURE;
        }

        $command = StaleConfigurationCacheRecovery::buildRerunCommand(
            PHP_BINARY,
            $this->upgradeCommandName(),
            $this->upgradeRerunOptionNames(),
            fn (string $option) => $this->option($option),
            fn (string $option, bool $onlyParams) => $this->input->hasParameterOption($option, $onlyParams),
            fn (string $option, mixed $default, bool $onlyParams) => $this->input->getParameterOption($option, $default, $onlyParams),
        );

        $sanitizer = StaleConfigurationCacheRecovery::createOutputSanitizer();
        $result = Process::path(base_path())
            ->forever()
            ->env(StaleConfigurationCacheRecovery::childProcessEnvironment())
            ->run(
                $command,
                function (string $type, string $output) use ($sanitizer): void {
                    $this->output->write($sanitizer->push($output));
                },
            );
        $this->output->write($sanitizer->finish());

        $childExitCode = StaleConfigurationCacheRecovery::preserveExitCode($result->exitCode());

        if ($childExitCode !== self::SUCCESS) {
            return $childExitCode;
        }

        return $this->recacheConfigurationInFreshProcess();
    }

    /**
     * Rebuilds config, routes, events and views in fresh processes with the same `--env` as
     * this command, and fails when any subcommand fails (unlike stock `optimize`). Use this
     * on both the matching-cache path and after stale recovery. If the product registers
     * custom optimize hooks, mirror their clear/rebuild here or keep calling them explicitly
     * after these four commands.
     */
    protected function recacheConfigurationInFreshProcess(): int
    {
        $this->info('Caching the configuration, routes, events and views again in a fresh process…');

        $environmentName = $this->selectedUpgradeEnvironmentName();
        $sanitizer = StaleConfigurationCacheRecovery::createOutputSanitizer();

        foreach (StaleConfigurationCacheRecovery::recacheCommands(PHP_BINARY, $environmentName) as $command) {
            $result = Process::path(base_path())->forever()->run(
                $command,
                function (string $type, string $output) use ($sanitizer): void {
                    $this->output->write($sanitizer->push($output));
                },
            );
            $this->output->write($sanitizer->finish());

            $exitCode = StaleConfigurationCacheRecovery::preserveExitCode($result->exitCode());

            if ($exitCode !== self::SUCCESS) {
                $this->error('Failed to rebuild caches with `'.implode(' ', array_slice($command, 2)).'` (exit '.$exitCode.').');

                return $exitCode;
            }
        }

        return self::SUCCESS;
    }
}
