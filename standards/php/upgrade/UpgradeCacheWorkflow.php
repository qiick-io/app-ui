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
     * @param  list<string>  $booleanOptionNames
     * @param  callable(string): mixed  $optionValue
     * @param  callable(string, bool): bool  $hasParameterOption
     * @param  callable(string, mixed, bool): mixed  $parameterOption
     * @return list<string>
     */
    public static function buildUpgradeCommand(
        string $phpBinary,
        string $upgradeCommandName,
        array $booleanOptionNames,
        callable $optionValue,
        callable $hasParameterOption,
        callable $parameterOption,
    ): array {
        $command = [$phpBinary, 'artisan', $upgradeCommandName, '--no-interaction'];
        $explicitEnvironment = self::explicitCliEnvironment($hasParameterOption, $parameterOption);

        if ($explicitEnvironment !== null) {
            $command[] = '--env='.$explicitEnvironment;
        }

        foreach ($booleanOptionNames as $option) {
            if ($optionValue($option)) {
                $command[] = '--'.$option;
            }
        }

        return $command;
    }

    /**
     * Only the CLI `--env` value when the operator passed it. Never synthesise from
     * `app()->environment()` / exported `APP_ENV`, so children inherit the same process
     * environment Laravel already selected when the flag is absent.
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
     * @param  array<string, string|null>  $parentEnvironment
     * @return array<string, string|null>
     */
    public static function workerEnvironment(bool $hadConfigCache, array $parentEnvironment = []): array
    {
        return [
            ...$parentEnvironment,
            self::WORKER_ENVIRONMENT_VARIABLE => '1',
            self::HAD_CONFIG_CACHE_ENVIRONMENT_VARIABLE => $hadConfigCache ? '1' : '0',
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
    public static function recacheCommands(string $phpBinary, ?string $explicitCliEnvironment = null): array
    {
        $commands = [];

        foreach (['config:cache', 'route:cache', 'event:cache', 'view:cache'] as $artisanCommand) {
            $argv = [$phpBinary, 'artisan', $artisanCommand, '--no-interaction'];

            if ($explicitCliEnvironment !== null) {
                $argv[] = '--env='.$explicitCliEnvironment;
            }

            $commands[] = $argv;
        }

        return $commands;
    }

    /**
     * @return list<string>
     */
    public static function configClearCommand(string $phpBinary, ?string $explicitCliEnvironment = null): array
    {
        $command = [$phpBinary, 'artisan', 'config:clear', '--no-interaction'];

        if ($explicitCliEnvironment !== null) {
            $command[] = '--env='.$explicitCliEnvironment;
        }

        return $command;
    }

    public static function createOutputSanitizer(): ChildOutputSanitizer
    {
        return new ChildOutputSanitizer;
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
