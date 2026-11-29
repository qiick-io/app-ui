<?php

declare(strict_types=1);

namespace App\Traits;

use App\Services\Upgrade\ConfigurationCache;
use App\Services\Upgrade\UpgradeCacheWorkflow;
use Illuminate\Support\Facades\Process;

/**
 * Clear-first configuration handling for `<app>:upgrade`. Never trusts a config cache this
 * process did not build: clears the on-disk cache, re-runs the upgrade in a fresh process when
 * the parent booted from a cache, rebuilds caches only when the deploy had them (fresh children,
 * explicit CLI `--env` only), then lets the product call `queue:restart` on the success path.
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
     * clearing failed); returns null to continue upgrade steps in this process.
     */
    protected function beginUpgradeWithFreshConfiguration(): ?int
    {
        if (UpgradeCacheWorkflow::isCacheWorker()) {
            return null;
        }

        $hadConfigCache = $this->laravel->configurationIsCached();
        $cachedConfigurationPath = $this->laravel->getCachedConfigPath();
        $explicitEnvironment = $this->explicitCliEnvironmentOption();

        if (! $this->clearConfigurationCacheForUpgrade($cachedConfigurationPath, $explicitEnvironment)) {
            return self::FAILURE;
        }

        if (! $hadConfigCache) {
            return null;
        }

        $this->warn('The configuration was cached at the start of this upgrade: cleared it and continuing in a fresh process.');

        return $this->runUpgradeInFreshProcess(hadConfigCache: true);
    }

    /**
     * Call after migrate / package checks and `optimize:clear`, before `queue:restart`.
     * Rebuilds config/routes/events/views in fresh processes only when this worker replaced
     * a cached boot. Returns early with failure when a recache subcommand fails; on success
     * returns SUCCESS so the product can still run `queue:restart` and its success tail.
     */
    protected function finishUpgradeConfigurationCache(): int
    {
        if (! UpgradeCacheWorkflow::shouldRebuildConfigurationCache()) {
            return self::SUCCESS;
        }

        return $this->recacheConfigurationInFreshProcess();
    }

    /**
     * Only the CLI `--env` value when present. Children inherit the same process environment
     * when the operator did not pass the flag.
     */
    protected function explicitCliEnvironmentOption(): ?string
    {
        return UpgradeCacheWorkflow::explicitCliEnvironment(
            fn (string $option, bool $onlyParams) => $this->input->hasParameterOption($option, $onlyParams),
            fn (string $option, mixed $default, bool $onlyParams) => $this->input->getParameterOption($option, $default, $onlyParams),
        );
    }

    /**
     * Deletes the cache file and runs `config:clear` in a fresh process.
     */
    protected function clearConfigurationCacheForUpgrade(
        string $cachedConfigurationPath,
        ?string $explicitCliEnvironment,
    ): bool {
        if (! ConfigurationCache::purge($cachedConfigurationPath)) {
            $this->error('Could not remove the configuration cache at '.$cachedConfigurationPath.'; prefer clear-config-cache.php or delete the file, then re-run. APP_CONFIG_CACHE is only a temporary bypass.');

            return false;
        }

        $sanitizer = UpgradeCacheWorkflow::createOutputSanitizer();
        $result = Process::path(base_path())->forever()->run(
            UpgradeCacheWorkflow::configClearCommand(PHP_BINARY, $explicitCliEnvironment),
            function (string $type, string $output) use ($sanitizer): void {
                $this->output->write($sanitizer->push($output));
            },
        );
        $this->output->write($sanitizer->finish());

        if (! ConfigurationCache::isAbsent($cachedConfigurationPath)) {
            $this->error('The configuration cache is still present at '.$cachedConfigurationPath.' after clearing.');

            return false;
        }

        // config:clear against an already-absent file should succeed; a non-zero still means trouble.
        if (UpgradeCacheWorkflow::preserveExitCode($result->exitCode()) !== self::SUCCESS) {
            $this->error('config:clear failed while preparing a fresh upgrade configuration.');

            return false;
        }

        return true;
    }

    /**
     * Re-runs this upgrade command in a new process that boots from files (no config cache).
     */
    protected function runUpgradeInFreshProcess(bool $hadConfigCache): int
    {
        $command = UpgradeCacheWorkflow::buildUpgradeCommand(
            PHP_BINARY,
            $this->upgradeCommandName(),
            $this->upgradeRerunOptionNames(),
            fn (string $option) => $this->option($option),
            fn (string $option, bool $onlyParams) => $this->input->hasParameterOption($option, $onlyParams),
            fn (string $option, mixed $default, bool $onlyParams) => $this->input->getParameterOption($option, $default, $onlyParams),
        );

        $sanitizer = UpgradeCacheWorkflow::createOutputSanitizer();
        $result = Process::path(base_path())
            ->forever()
            ->env(UpgradeCacheWorkflow::workerEnvironment($hadConfigCache))
            ->run(
                $command,
                function (string $type, string $output) use ($sanitizer): void {
                    $this->output->write($sanitizer->push($output));
                },
            );
        $this->output->write($sanitizer->finish());

        return UpgradeCacheWorkflow::preserveExitCode($result->exitCode());
    }

    /**
     * Rebuilds caches in fresh processes. Forwards CLI `--env` only when the operator passed it.
     */
    protected function recacheConfigurationInFreshProcess(): int
    {
        $this->info('Caching the configuration, routes, events and views again in a fresh process…');

        $explicitEnvironment = $this->explicitCliEnvironmentOption();
        $sanitizer = UpgradeCacheWorkflow::createOutputSanitizer();

        foreach (UpgradeCacheWorkflow::recacheCommands(PHP_BINARY, $explicitEnvironment) as $command) {
            $result = Process::path(base_path())->forever()->run(
                $command,
                function (string $type, string $output) use ($sanitizer): void {
                    $this->output->write($sanitizer->push($output));
                },
            );
            $this->output->write($sanitizer->finish());

            $exitCode = UpgradeCacheWorkflow::preserveExitCode($result->exitCode());

            if ($exitCode !== self::SUCCESS) {
                $this->error('Failed to rebuild caches with `'.implode(' ', array_slice($command, 2)).'` (exit '.$exitCode.').');

                return $exitCode;
            }
        }

        return self::SUCCESS;
    }
}
