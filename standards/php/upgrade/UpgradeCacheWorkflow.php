<?php

declare(strict_types=1);

namespace App\Services\Upgrade;

/**
 * Pure helpers for the clear-first upgrade cache workflow (no fingerprinting).
 * Kept free of the Artisan container so behavioural tests run without Laravel.
 *
 * Target environment comes only from CLI `--env` or process `APP_ENV` — never from a
 * cached `app.environment` value. Cached config is compared for disagreement only.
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
     * Operator/process target for this upgrade (`--env` or process APP_ENV). Absent when
     * neither was set — children must not receive a synthesised `--env`.
     */
    public const TARGET_ENVIRONMENT_VARIABLE = 'QIICK_UPGRADE_TARGET_ENV';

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
        ?string $targetEnvironment,
    ): array {
        $command = [$phpBinary, 'artisan', $upgradeCommandName, '--no-interaction'];

        if ($targetEnvironment !== null && $targetEnvironment !== '') {
            $command[] = '--env='.$targetEnvironment;
        }

        foreach ($booleanOptionNames as $option) {
            if ($optionValue($option)) {
                $command[] = '--'.$option;
            }
        }

        return $command;
    }

    /**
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
     * Process `APP_ENV` from the environment array / PHP env — never from cached config.
     *
     * @param  array<string, string|null>|null  $environment
     */
    public static function processAppEnvironment(?array $environment = null): ?string
    {
        $value = $environment['APP_ENV']
            ?? $_ENV['APP_ENV']
            ?? $_SERVER['APP_ENV']
            ?? getenv('APP_ENV');

        if (! is_string($value) || $value === '' || $value === false) {
            return null;
        }

        return $value;
    }

    /**
     * CLI `--env` wins; otherwise process `APP_ENV`. Cached config is never a source.
     */
    public static function targetEnvironment(?string $explicitCliEnvironment, ?string $processAppEnvironment): ?string
    {
        if ($explicitCliEnvironment !== null && $explicitCliEnvironment !== '') {
            return $explicitCliEnvironment;
        }

        if ($processAppEnvironment !== null && $processAppEnvironment !== '') {
            return $processAppEnvironment;
        }

        return null;
    }

    /**
     * True when an operator/process target is set and the cached (or Laravel) environment name differs.
     */
    public static function environmentDisagrees(?string $targetEnvironment, ?string $cachedOrLaravelEnvironment): bool
    {
        return $targetEnvironment !== null
            && $targetEnvironment !== ''
            && $cachedOrLaravelEnvironment !== null
            && $cachedOrLaravelEnvironment !== ''
            && $targetEnvironment !== $cachedOrLaravelEnvironment;
    }

    /**
     * @param  array<string, string|null|false>  $parentEnvironment
     * @return array<string, string|null|false>
     */
    public static function workerEnvironment(
        bool $hadConfigCache,
        ?string $targetEnvironment,
        array $parentEnvironment = [],
    ): array {
        $environment = [
            ...$parentEnvironment,
            self::WORKER_ENVIRONMENT_VARIABLE => '1',
            self::HAD_CONFIG_CACHE_ENVIRONMENT_VARIABLE => $hadConfigCache ? '1' : '0',
        ];

        if ($targetEnvironment !== null && $targetEnvironment !== '') {
            $environment[self::TARGET_ENVIRONMENT_VARIABLE] = $targetEnvironment;
            $environment['APP_ENV'] = $targetEnvironment;
        } else {
            // Prevent a parent's dotenv-injected APP_ENV from forcing .env.{env} on children.
            $environment[self::TARGET_ENVIRONMENT_VARIABLE] = '';
            $environment['APP_ENV'] = false;
        }

        return $environment;
    }

    /**
     * Environment for recache / config:clear children: keep the target stable, or scrub
     * APP_ENV so a dotenv-injected value cannot select another file.
     *
     * @return array<string, string|null|false>
     */
    public static function recacheChildEnvironment(?string $targetEnvironment): array
    {
        if ($targetEnvironment !== null && $targetEnvironment !== '') {
            return [
                self::TARGET_ENVIRONMENT_VARIABLE => $targetEnvironment,
                'APP_ENV' => $targetEnvironment,
            ];
        }

        return [
            self::TARGET_ENVIRONMENT_VARIABLE => '',
            'APP_ENV' => false,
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
    public static function targetEnvironmentFromMarker(?array $environment = null): ?string
    {
        $value = $environment[self::TARGET_ENVIRONMENT_VARIABLE]
            ?? $_ENV[self::TARGET_ENVIRONMENT_VARIABLE]
            ?? $_SERVER[self::TARGET_ENVIRONMENT_VARIABLE]
            ?? getenv(self::TARGET_ENVIRONMENT_VARIABLE);

        if (! is_string($value) || $value === '' || $value === false) {
            return null;
        }

        return $value;
    }

    /**
     * When a target was pinned, the current Laravel environment must match before recache.
     * When no target was pinned, allow recache (children scrub APP_ENV).
     */
    public static function canRecacheWithTargetEnvironment(?string $targetEnvironment, string $currentLaravelEnvironment): bool
    {
        if ($targetEnvironment === null || $targetEnvironment === '') {
            return true;
        }

        return $targetEnvironment === $currentLaravelEnvironment;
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
    public static function recacheCommands(string $phpBinary, ?string $targetEnvironment = null): array
    {
        $commands = [];

        foreach (['config:cache', 'route:cache', 'event:cache', 'view:cache'] as $artisanCommand) {
            $argv = [$phpBinary, 'artisan', $artisanCommand, '--no-interaction'];

            if ($targetEnvironment !== null && $targetEnvironment !== '') {
                $argv[] = '--env='.$targetEnvironment;
            }

            $commands[] = $argv;
        }

        return $commands;
    }

    /**
     * @return list<string>
     */
    public static function configClearCommand(string $phpBinary, ?string $targetEnvironment = null): array
    {
        $command = [$phpBinary, 'artisan', 'config:clear', '--no-interaction'];

        if ($targetEnvironment !== null && $targetEnvironment !== '') {
            $command[] = '--env='.$targetEnvironment;
        }

        return $command;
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

        if ($finishPosition !== null && ! self::finishFailureIsPropagated($handleBody)) {
            $errors[] = 'handle() must return finishUpgradeConfigurationCache() only when it is not SUCCESS, then reach queue:restart on success.';
        }

        if ($finishPosition !== null && self::finishResultIsReturnedUnconditionally($handleBody)) {
            $errors[] = 'handle() must not assign finishUpgradeConfigurationCache() and return it before queue:restart.';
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

    private static function finishFailureIsPropagated(string $handleBody): bool
    {
        return preg_match(
            '/if\s*\(\s*\(\s*\$\w+\s*=\s*\$this->finishUpgradeConfigurationCache\s*\(\s*\)\s*\)\s*!==\s*(?:self::)?SUCCESS\s*\)\s*(?:\{[^}]*return\s+\$\w+|return\s+\$\w+)/s',
            $handleBody,
        ) === 1;
    }

    private static function finishResultIsReturnedUnconditionally(string $handleBody): bool
    {
        if (preg_match('/return\s+\$this->finishUpgradeConfigurationCache\s*\(/', $handleBody) === 1) {
            return true;
        }

        // $exitCode = $this->finishUpgradeConfigurationCache(); return $exitCode;
        return preg_match(
            '/\$\w+\s*=\s*\$this->finishUpgradeConfigurationCache\s*\([^;]*;\s*return\s+\$\w+\s*;/s',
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
                '/\$\w+\s*=\s*\$this->finishUpgradeConfigurationCache\s*\([^;]*;\s*return\s+\$\w+/s',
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
