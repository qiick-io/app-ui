<?php

declare(strict_types=1);

namespace App\Services\Upgrade;

/**
 * Pure helpers for the clear-first upgrade cache workflow (no fingerprinting).
 * Kept free of the Artisan container so behavioural tests run without Laravel.
 *
 * Copy from qiick-io/app-ui `standards/php/upgrade/` with the trait.
 */
class UpgradeCacheWorkflow
{
    /** This process is the fresh worker that runs after the config cache was cleared. */
    public const WORKER_ENVIRONMENT_VARIABLE = 'QIICK_UPGRADE_CACHE_WORKER';

    /** The parent booted with a config cache; the worker must rebuild caches at the end. */
    public const HAD_CONFIG_CACHE_ENVIRONMENT_VARIABLE = 'QIICK_UPGRADE_HAD_CONFIG_CACHE';

    /**
     * Laravel environment the parent resolved for this upgrade. Children always receive
     * `--env=<pinned>` so dotenv selection stays stable across nested processes.
     */
    public const PINNED_ENVIRONMENT_VARIABLE = 'QIICK_UPGRADE_PINNED_ENV';

    /**
     * @param  list<string>  $booleanOptionNames
     * @param  callable(string): mixed  $optionValue
     * @return list<string>
     */
    public static function buildUpgradeCommand(
        string $phpBinary,
        string $upgradeCommandName,
        array $booleanOptionNames,
        callable $optionValue,
        string $resolvedEnvironment,
    ): array {
        $command = [
            $phpBinary,
            'artisan',
            $upgradeCommandName,
            '--no-interaction',
            '--env='.$resolvedEnvironment,
        ];

        foreach ($booleanOptionNames as $option) {
            if ($optionValue($option)) {
                $command[] = '--'.$option;
            }
        }

        return $command;
    }

    /**
     * Only the CLI `--env` value when the operator passed it (diagnostics / docs).
     * Children must use {@see pinChildEnvironment()}, not this alone.
     *
     * @param  callable(string, bool): bool  $hasParameterOption
     * @param  callable(string, mixed, bool): mixed  $parameterOption
     */
    public static function explicitCliEnvironment(
        callable $hasParameterOption,
        callable $parameterOption,
    ): ?string {
        if (! $hasParameterOption('--env', true)) {
            return null;
        }

        $environment = $parameterOption('--env', null, true);

        return is_string($environment) && $environment !== '' ? $environment : null;
    }

    /**
     * Environment string every child Artisan process must receive as `--env=`.
     * Prefer the CLI flag when present; otherwise the Laravel-resolved name from
     * the parent/worker that is about to spawn children.
     */
    public static function pinChildEnvironment(?string $explicitCliEnvironment, string $resolvedLaravelEnvironment): string
    {
        if ($explicitCliEnvironment !== null && $explicitCliEnvironment !== '') {
            return $explicitCliEnvironment;
        }

        return $resolvedLaravelEnvironment;
    }

    /**
     * @param  array<string, string|null>  $parentEnvironment
     * @return array<string, string|null>
     */
    public static function workerEnvironment(
        bool $hadConfigCache,
        string $pinnedEnvironment,
        array $parentEnvironment = [],
    ): array {
        return [
            ...$parentEnvironment,
            self::WORKER_ENVIRONMENT_VARIABLE => '1',
            self::HAD_CONFIG_CACHE_ENVIRONMENT_VARIABLE => $hadConfigCache ? '1' : '0',
            self::PINNED_ENVIRONMENT_VARIABLE => $pinnedEnvironment,
        ];
    }

    /**
     * @param  array<string, string|null>|null  $environment
     */
    public static function isCacheWorker(?array $environment = null): bool
    {
        return self::environmentFlag(self::WORKER_ENVIRONMENT_VARIABLE, $environment);
    }

    /**
     * @param  array<string, string|null>|null  $environment
     */
    public static function shouldRebuildConfigurationCache(?array $environment = null): bool
    {
        return self::environmentFlag(self::HAD_CONFIG_CACHE_ENVIRONMENT_VARIABLE, $environment);
    }

    /**
     * @param  array<string, string|null>|null  $environment
     */
    public static function pinnedEnvironment(?array $environment = null): ?string
    {
        $value = $environment[self::PINNED_ENVIRONMENT_VARIABLE]
            ?? $_ENV[self::PINNED_ENVIRONMENT_VARIABLE]
            ?? $_SERVER[self::PINNED_ENVIRONMENT_VARIABLE]
            ?? getenv(self::PINNED_ENVIRONMENT_VARIABLE);

        if (! is_string($value) || $value === '' || $value === false) {
            return null;
        }

        return $value;
    }

    /**
     * Refuse recache when this process's Laravel environment is not the pinned one.
     */
    public static function canRecacheWithPinnedEnvironment(?string $pinnedEnvironment, string $currentEnvironment): bool
    {
        return $pinnedEnvironment !== null
            && $pinnedEnvironment !== ''
            && $pinnedEnvironment === $currentEnvironment;
    }

    public static function preserveExitCode(int $childExitCode): int
    {
        if ($childExitCode === 0) {
            return 0;
        }

        return $childExitCode > 0 ? $childExitCode : 1;
    }

    /**
     * @return list<list<string>>
     */
    public static function recacheCommands(string $phpBinary, string $pinnedEnvironment): array
    {
        $commands = [];

        foreach (['config:cache', 'route:cache', 'event:cache', 'view:cache'] as $artisanCommand) {
            $commands[] = [
                $phpBinary,
                'artisan',
                $artisanCommand,
                '--no-interaction',
                '--env='.$pinnedEnvironment,
            ];
        }

        return $commands;
    }

    /**
     * @return list<string>
     */
    public static function configClearCommand(string $phpBinary, string $pinnedEnvironment): array
    {
        return [
            $phpBinary,
            'artisan',
            'config:clear',
            '--no-interaction',
            '--env='.$pinnedEnvironment,
        ];
    }

    /**
     * Validates the documented `handle()` wiring for F35 / behaviour tests.
     *
     * @return list<string>
     */
    public static function validateHandleWiring(string $handleBody): array
    {
        $errors = [];
        $beginPosition = self::matchPosition($handleBody, '/\$this->beginUpgradeWithFreshConfiguration\s*\(/');
        $finishPosition = self::matchPosition($handleBody, '/\$this->finishUpgradeConfigurationCache\s*\(/');
        $migratePosition = self::matchPosition(
            $handleBody,
            '/\$this->call\(\s*[\'"]migrate[\'"]|Artisan::call\(\s*[\'"]migrate[\'"]/',
        );
        $queueRestartPosition = self::matchPosition($handleBody, '/[\'"]queue:restart[\'"]/');

        if ($beginPosition === null) {
            $errors[] = 'handle() must call beginUpgradeWithFreshConfiguration() before migrate / package checks.';
        }

        if ($finishPosition === null) {
            $errors[] = 'handle() must call finishUpgradeConfigurationCache() before queue:restart.';
        }

        if ($queueRestartPosition === null) {
            $errors[] = 'handle() must call queue:restart after a successful finishUpgradeConfigurationCache().';
        }

        if ($beginPosition !== null && $migratePosition !== null && $migratePosition < $beginPosition) {
            $errors[] = 'handle() must not call migrate before beginUpgradeWithFreshConfiguration().';
        }

        if ($beginPosition !== null && ! self::beginResultIsPropagated($handleBody)) {
            $errors[] = 'handle() must return the beginUpgradeWithFreshConfiguration() exit code when it is non-null.';
        }

        if ($finishPosition !== null && self::finishResultIsReturnedUnconditionally($handleBody)) {
            $errors[] = 'handle() must return finishUpgradeConfigurationCache() only on failure, then reach queue:restart on success.';
        }

        if (
            $finishPosition !== null
            && $queueRestartPosition !== null
            && $queueRestartPosition < $finishPosition
        ) {
            $errors[] = 'handle() must call queue:restart after finishUpgradeConfigurationCache().';
        }

        if (
            $finishPosition !== null
            && $queueRestartPosition !== null
            && self::queueRestartIsUnreachableAfterFinish($handleBody, $finishPosition, $queueRestartPosition)
        ) {
            $errors[] = 'handle() queue:restart is unreachable after an unconditional return of finishUpgradeConfigurationCache().';
        }

        if (preg_match('/\$this->call\(\s*[\'"]optimize[\'"]/', $handleBody) === 1) {
            $errors[] = 'do not call in-process optimize for config recache; finishUpgradeConfigurationCache() rebuilds in fresh processes.';
        }

        return $errors;
    }

    private static function beginResultIsPropagated(string $handleBody): bool
    {
        return preg_match(
            '/if\s*\(\s*\(\s*\$\w+\s*=\s*\$this->beginUpgradeWithFreshConfiguration\s*\(\s*\)\s*\)\s*!==\s*null\s*\)\s*(?:\{[^}]*return\s+\$\w+|return\s+\$\w+)/s',
            $handleBody,
        ) === 1;
    }

    private static function finishResultIsReturnedUnconditionally(string $handleBody): bool
    {
        return preg_match(
            '/return\s+\$this->finishUpgradeConfigurationCache\s*\(/',
            $handleBody,
        ) === 1;
    }

    private static function queueRestartIsUnreachableAfterFinish(
        string $handleBody,
        int $finishPosition,
        int $queueRestartPosition,
    ): bool {
        $between = substr($handleBody, $finishPosition, $queueRestartPosition - $finishPosition);

        return preg_match('/return\s+\$this->finishUpgradeConfigurationCache\s*\(/', $between) === 1
            || preg_match(
                '/if\s*\(\s*\(\s*\$\w+\s*=\s*\$this->finishUpgradeConfigurationCache\s*\(\s*\)\s*\)\s*!==\s*null\s*\)\s*\{?\s*return/s',
                $between,
            ) === 1;
    }

    /**
     * @return int|null
     */
    private static function matchPosition(string $source, string $pattern): ?int
    {
        if (preg_match($pattern, $source, $matches, PREG_OFFSET_CAPTURE) !== 1) {
            return null;
        }

        return $matches[0][1];
    }

    /**
     * @param  array<string, string|null>|null  $environment
     */
    private static function environmentFlag(string $name, ?array $environment): bool
    {
        $value = $environment[$name]
            ?? $_ENV[$name]
            ?? $_SERVER[$name]
            ?? getenv($name);

        return $value === '1' || $value === 1 || $value === true;
    }
}
