<?php

declare(strict_types=1);

namespace App\Traits;

use App\Services\Upgrade\ConfigurationCache;
use App\Services\Upgrade\UpgradeCacheWorkflow;
use Illuminate\Support\Facades\Process;

/**
 * Clear-first configuration handling for `<app>:upgrade`. Never trusts a config cache this
 * process did not build: clears the on-disk cache, re-runs the upgrade in a fresh process when
 * the parent booted from a cache, re-checks immediately before migrate, rebuilds caches only when
 * the deploy had them, then lets the product call `queue:restart` on the success path.
 *
 * Target environment is CLI `--env` or process `APP_ENV` only — never the environment name
 * stored inside a cached config. When those disagree with the cached config, the upgrade
 * refuses to treat the cache as authoritative and clears + re-runs with the process/CLI target.
 *
 * Child Artisan processes never relay stdout/stderr and never write child log files (removes
 * the SQL-binding leak class); only the step name and exit status are printed.
 *
 * Copy from qiick-io/app-ui `standards/php/upgrade/` (see README.md there).
 *
 * @mixin \Illuminate\Console\Command
 */
trait EnsuresFreshConfigurationForUpgradeTrait
{
    /**
     * Artisan name of this upgrade command (for example `excubia:upgrade`).
     */
    abstract protected function upgradeCommandName(): string;

    /**
     * Boolean option names to forward to the fresh upgrade worker (for example `force`,
     * `no-migrate`). Do not list `--sync-upstream` or flags the parent already applied.
     *
     * @return list<string>
     */
    abstract protected function upgradeRerunOptionNames(): array;

    /**
     * Call after `--sync-upstream` (code final) and before migrate / package checks.
     * Returns an exit code when this process should stop (the worker already finished, or
     * clearing / cache-race failed); returns null to continue upgrade steps in this process.
     */
    protected function beginUpgradeWithFreshConfiguration(): ?int
    {
        $cachedConfigurationPath = $this->laravel->getCachedConfigPath();
        $targetEnvironment = $this->targetEnvironmentForUpgrade();

        if (UpgradeCacheWorkflow::isCacheWorker()) {
            if ($this->laravel->configurationIsCached()) {
                $this->error('The upgrade worker booted from a configuration cache (it was recreated after the parent cleared it). Refusing to migrate; delete bootstrap/cache/config.php and re-run the upgrade.');

                return self::FAILURE;
            }

            if (! $this->clearConfigurationCacheForUpgrade($cachedConfigurationPath, $targetEnvironment)) {
                return self::FAILURE;
            }

            return $this->assertReadyToMigrateWithoutConfigurationCache($cachedConfigurationPath);
        }

        $hadConfigCache = $this->laravel->configurationIsCached();
        $cachedEnvironmentName = $hadConfigCache ? (string) $this->laravel->environment() : null;

        // Cached config is never the source for --env. When process/CLI target disagrees with
        // the name inside the cache, refuse that cache and recover by clearing + re-running.
        if (
            $hadConfigCache
            && UpgradeCacheWorkflow::environmentDisagrees($targetEnvironment, $cachedEnvironmentName)
        ) {
            $this->warn(
                'Process/CLI environment ('.($targetEnvironment ?? 'unset')
                .') disagrees with the cached configuration ('.$cachedEnvironmentName
                .'); refusing the cached environment and clearing it.',
            );
        }

        if (! $this->clearConfigurationCacheForUpgrade($cachedConfigurationPath, $targetEnvironment)) {
            return self::FAILURE;
        }

        if ($hadConfigCache) {
            $this->warn('The configuration was cached at the start of this upgrade: cleared it and continuing in a fresh process.');

            return $this->runUpgradeInFreshProcess(
                hadConfigCache: true,
                targetEnvironment: $targetEnvironment,
            );
        }

        return $this->assertReadyToMigrateWithoutConfigurationCache($cachedConfigurationPath);
    }

    /**
     * Call after migrate / package checks and `optimize:clear`, before `queue:restart`.
     */
    protected function finishUpgradeConfigurationCache(): int
    {
        if (! UpgradeCacheWorkflow::shouldRebuildConfigurationCache()) {
            return self::SUCCESS;
        }

        $targetEnvironment = UpgradeCacheWorkflow::targetEnvironmentFromMarker()
            ?? $this->targetEnvironmentForUpgrade();
        $currentEnvironment = (string) $this->laravel->environment();

        if (! UpgradeCacheWorkflow::canRecacheWithTargetEnvironment($targetEnvironment, $currentEnvironment)) {
            $this->error(
                'Refusing to rebuild caches: target environment ('
                .($targetEnvironment ?? 'none')
                .') differs from this process ('.$currentEnvironment.').',
            );

            return self::FAILURE;
        }

        return $this->recacheConfigurationInFreshProcess($targetEnvironment);
    }

    /**
     * CLI `--env` or process `APP_ENV` only. Never `$this->laravel->environment()` from a cache.
     */
    protected function targetEnvironmentForUpgrade(): ?string
    {
        return UpgradeCacheWorkflow::targetEnvironment(
            $this->explicitCliEnvironmentOption(),
            UpgradeCacheWorkflow::processAppEnvironment(),
        );
    }

    /**
     * Only the CLI `--env` value when present.
     */
    protected function explicitCliEnvironmentOption(): ?string
    {
        return UpgradeCacheWorkflow::explicitCliEnvironment(
            fn (string $option, bool $onlyParams) => $this->input->hasParameterOption($option, $onlyParams),
            fn (string $option, mixed $default, bool $onlyParams) => $this->input->getParameterOption($option, $default, $onlyParams),
        );
    }

    /**
     * Deletes the cache file and runs `config:clear` in a fresh process (no output relay, no log file).
     */
    protected function clearConfigurationCacheForUpgrade(
        string $cachedConfigurationPath,
        ?string $targetEnvironment,
    ): bool {
        if (! ConfigurationCache::purge($cachedConfigurationPath)) {
            $this->error('Could not remove the configuration cache at '.$cachedConfigurationPath.'; prefer clear-config-cache.php or delete the file, then re-run. APP_CONFIG_CACHE is only a temporary bypass.');

            return false;
        }

        $exitCode = $this->runChildArtisanStep(
            'config:clear',
            UpgradeCacheWorkflow::configClearCommand(PHP_BINARY, $targetEnvironment),
            UpgradeCacheWorkflow::recacheChildEnvironment($targetEnvironment),
        );

        if (! ConfigurationCache::isAbsent($cachedConfigurationPath)) {
            $this->error('The configuration cache is still present at '.$cachedConfigurationPath.' after clearing.');

            return false;
        }

        if ($exitCode !== self::SUCCESS) {
            $this->error('config:clear failed while preparing a fresh upgrade configuration.');

            return false;
        }

        return true;
    }

    /**
     * Final gate immediately before migrate.
     */
    protected function assertReadyToMigrateWithoutConfigurationCache(string $cachedConfigurationPath): ?int
    {
        if ($this->laravel->configurationIsCached()) {
            $this->error('This upgrade process still has a cached configuration loaded; refusing to migrate. Delete '.$cachedConfigurationPath.' and re-run.');

            return self::FAILURE;
        }

        if (! ConfigurationCache::isAbsent($cachedConfigurationPath)) {
            if (! ConfigurationCache::purge($cachedConfigurationPath) || ! ConfigurationCache::isAbsent($cachedConfigurationPath)) {
                $this->error('The configuration cache reappeared at '.$cachedConfigurationPath.' before migrate and could not be removed.');

                return self::FAILURE;
            }
        }

        return null;
    }

    /**
     * Re-runs this upgrade command in a new process that boots from files (no config cache).
     */
    protected function runUpgradeInFreshProcess(bool $hadConfigCache, ?string $targetEnvironment): int
    {
        $command = UpgradeCacheWorkflow::buildUpgradeCommand(
            PHP_BINARY,
            $this->upgradeCommandName(),
            $this->upgradeRerunOptionNames(),
            fn (string $option) => $this->option($option),
            $targetEnvironment,
        );

        return $this->runChildArtisanStep(
            $this->upgradeCommandName(),
            $command,
            UpgradeCacheWorkflow::workerEnvironment($hadConfigCache, $targetEnvironment),
        );
    }

    /**
     * Rebuilds caches in fresh processes under the same target environment rules.
     */
    protected function recacheConfigurationInFreshProcess(?string $targetEnvironment): int
    {
        $this->info('Caching the configuration, routes, events and views again in a fresh process…');

        $childEnvironment = UpgradeCacheWorkflow::recacheChildEnvironment($targetEnvironment);

        foreach (UpgradeCacheWorkflow::recacheCommands(PHP_BINARY, $targetEnvironment) as $command) {
            $stepName = $command[2];
            $exitCode = $this->runChildArtisanStep($stepName, $command, $childEnvironment);

            if ($exitCode !== self::SUCCESS) {
                $this->error('Failed to rebuild caches with `'.$stepName.'` (exit '.$exitCode.').');

                return $exitCode;
            }
        }

        return self::SUCCESS;
    }

    /**
     * Runs a child Artisan command without relaying stdout/stderr and without writing a log
     * file (bindings must never land on disk from this helper). Prints only step name and exit.
     *
     * @param  list<string>  $command
     * @param  array<string, string|null|false>  $environment
     */
    protected function runChildArtisanStep(string $stepName, array $command, array $environment = []): int
    {
        $this->info('Running '.$stepName.'…');

        $process = Process::path(base_path())->forever();

        if ($environment !== []) {
            $process = $process->env($environment);
        }

        $result = $process->run($command);
        $exitCode = UpgradeCacheWorkflow::preserveExitCode($result->exitCode());
        $this->line($stepName.' exited '.$exitCode.'.');

        return $exitCode;
    }
}
