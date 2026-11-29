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
 * the deploy had them (fresh children pinned to this process's resolved environment), then lets
 * the product call `queue:restart` on the success path.
 *
 * Child Artisan processes never relay stdout/stderr to the deploy console (removes the SQL-leak
 * class); only the step name, exit status and a log path are printed.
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
        $pinnedEnvironment = $this->pinnedEnvironmentForChildren();

        if (UpgradeCacheWorkflow::isCacheWorker()) {
            // One-shot: never spawn another recovery from the worker.
            if ($this->laravel->configurationIsCached()) {
                $this->error('The upgrade worker booted from a configuration cache (it was recreated after the parent cleared it). Refusing to migrate; delete bootstrap/cache/config.php and re-run the upgrade.');

                return self::FAILURE;
            }

            // Clear again in the same step that continues the upgrade work.
            if (! $this->clearConfigurationCacheForUpgrade($cachedConfigurationPath, $pinnedEnvironment)) {
                return self::FAILURE;
            }

            return $this->assertReadyToMigrateWithoutConfigurationCache($cachedConfigurationPath);
        }

        $hadConfigCache = $this->laravel->configurationIsCached();

        if (! $this->clearConfigurationCacheForUpgrade($cachedConfigurationPath, $pinnedEnvironment)) {
            return self::FAILURE;
        }

        if ($hadConfigCache) {
            $this->warn('The configuration was cached at the start of this upgrade: cleared it and continuing in a fresh process.');

            return $this->runUpgradeInFreshProcess(
                hadConfigCache: true,
                pinnedEnvironment: $pinnedEnvironment,
            );
        }

        return $this->assertReadyToMigrateWithoutConfigurationCache($cachedConfigurationPath);
    }

    /**
     * Call after migrate / package checks and `optimize:clear`, before `queue:restart`.
     * Rebuilds config/routes/events/views in fresh processes only when this worker replaced
     * a cached boot, and only when this process still matches the pinned environment.
     * Returns early with failure when a recache subcommand fails; on success returns SUCCESS
     * so the product can still run `queue:restart` and its success tail.
     */
    protected function finishUpgradeConfigurationCache(): int
    {
        if (! UpgradeCacheWorkflow::shouldRebuildConfigurationCache()) {
            return self::SUCCESS;
        }

        $pinnedEnvironment = UpgradeCacheWorkflow::pinnedEnvironment();
        $currentEnvironment = $this->resolvedUpgradeEnvironment();

        if (! UpgradeCacheWorkflow::canRecacheWithPinnedEnvironment($pinnedEnvironment, $currentEnvironment)) {
            $this->error(
                'Refusing to rebuild caches: pinned upgrade environment ('
                .($pinnedEnvironment ?? 'none')
                .') differs from this process ('.$currentEnvironment.').',
            );

            return self::FAILURE;
        }

        /** @var string $pinnedEnvironment */
        return $this->recacheConfigurationInFreshProcess($pinnedEnvironment);
    }

    /**
     * Environment every child must receive as `--env=`: CLI flag when present, otherwise
     * Laravel's resolved environment for this process.
     */
    protected function pinnedEnvironmentForChildren(): string
    {
        return UpgradeCacheWorkflow::pinChildEnvironment(
            $this->explicitCliEnvironmentOption(),
            $this->resolvedUpgradeEnvironment(),
        );
    }

    /**
     * What Laravel selected for this process after bootstrap.
     */
    protected function resolvedUpgradeEnvironment(): string
    {
        return (string) $this->laravel->environment();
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
     * Deletes the cache file and runs `config:clear` in a fresh process (output to a log only).
     */
    protected function clearConfigurationCacheForUpgrade(
        string $cachedConfigurationPath,
        string $pinnedEnvironment,
    ): bool {
        if (! ConfigurationCache::purge($cachedConfigurationPath)) {
            $this->error('Could not remove the configuration cache at '.$cachedConfigurationPath.'; prefer clear-config-cache.php or delete the file, then re-run. APP_CONFIG_CACHE is only a temporary bypass.');

            return false;
        }

        $exitCode = $this->runChildArtisanStep(
            'config:clear',
            UpgradeCacheWorkflow::configClearCommand(PHP_BINARY, $pinnedEnvironment),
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
     * Final gate immediately before migrate: this process must not have booted from a cache,
     * and the on-disk cache file must be absent (purge once more if it reappeared).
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
    protected function runUpgradeInFreshProcess(bool $hadConfigCache, string $pinnedEnvironment): int
    {
        $command = UpgradeCacheWorkflow::buildUpgradeCommand(
            PHP_BINARY,
            $this->upgradeCommandName(),
            $this->upgradeRerunOptionNames(),
            fn (string $option) => $this->option($option),
            $pinnedEnvironment,
        );

        return $this->runChildArtisanStep(
            $this->upgradeCommandName(),
            $command,
            UpgradeCacheWorkflow::workerEnvironment($hadConfigCache, $pinnedEnvironment),
        );
    }

    /**
     * Rebuilds caches in fresh processes pinned to the same environment as this upgrade.
     */
    protected function recacheConfigurationInFreshProcess(string $pinnedEnvironment): int
    {
        $this->info('Caching the configuration, routes, events and views again in a fresh process…');

        foreach (UpgradeCacheWorkflow::recacheCommands(PHP_BINARY, $pinnedEnvironment) as $command) {
            $stepName = $command[2];
            $exitCode = $this->runChildArtisanStep($stepName, $command);

            if ($exitCode !== self::SUCCESS) {
                $this->error('Failed to rebuild caches with `'.$stepName.'` (exit '.$exitCode.').');

                return $exitCode;
            }
        }

        return self::SUCCESS;
    }

    /**
     * Runs a child Artisan command without relaying its stdout/stderr to the console.
     * Writes the raw child output to a log file and prints only the step name, exit status
     * and log path (removes the SQL-binding leak class from deploy output).
     *
     * @param  list<string>  $command
     * @param  array<string, string|null>  $environment
     */
    protected function runChildArtisanStep(string $stepName, array $command, array $environment = []): int
    {
        $logDirectory = storage_path('logs');

        if (! is_dir($logDirectory) && ! @mkdir($logDirectory, 0775, true) && ! is_dir($logDirectory)) {
            $this->error('Could not create '.$logDirectory.' for upgrade child logs.');

            return self::FAILURE;
        }

        $safeStep = preg_replace('/[^a-z0-9_-]+/i', '-', $stepName) ?? 'step';
        $logPath = $logDirectory.DIRECTORY_SEPARATOR.'qiick-upgrade-'.$safeStep.'-'.bin2hex(random_bytes(4)).'.log';

        $this->info('Running '.$stepName.'…');

        $process = Process::path(base_path())->forever();

        if ($environment !== []) {
            $process = $process->env($environment);
        }

        $result = $process->run($command);
        $childOutput = $result->output().$result->errorOutput();
        file_put_contents($logPath, $childOutput);

        $exitCode = UpgradeCacheWorkflow::preserveExitCode($result->exitCode());
        $this->line($stepName.' exited '.$exitCode.'. Child log: '.$logPath);

        return $exitCode;
    }
}
