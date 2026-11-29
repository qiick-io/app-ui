<?php

declare(strict_types=1);

namespace App\Services\Upgrade;

/**
 * Pure helpers for stale configuration-cache recovery during `<app>:upgrade`.
 * Kept free of the Artisan container so behavioural tests run without Laravel.
 *
 * Copy from qiick-io/app-ui `standards/php/upgrade/` with the trait and fingerprint service.
 */
class StaleConfigurationCacheRecovery
{
    public const RECOVERY_ENVIRONMENT_VARIABLE = 'QIICK_STALE_CONFIG_RECOVERED';

    /**
     * Build the argv for the one-shot upgrade child (no shell). Forwards Laravel's valued
     * `--env` and the product's opted-in boolean flags; never forwards upstream-sync flags.
     *
     * @param  list<string>  $booleanOptionNames
     * @param  callable(string): mixed  $optionValue
     * @param  callable(string, bool): bool  $hasParameterOption
     * @param  callable(string, mixed, bool): mixed  $parameterOption
     * @return list<string>
     */
    public static function buildRerunCommand(
        string $phpBinary,
        string $upgradeCommandName,
        array $booleanOptionNames,
        callable $optionValue,
        callable $hasParameterOption,
        callable $parameterOption,
    ): array {
        $command = [$phpBinary, 'artisan', $upgradeCommandName, '--no-interaction'];

        if ($hasParameterOption('--env', true)) {
            $environment = $parameterOption('--env', null, true);

            if (is_string($environment) && $environment !== '') {
                $command[] = '--env='.$environment;
            }
        }

        foreach ($booleanOptionNames as $option) {
            if ($optionValue($option)) {
                $command[] = '--'.$option;
            }
        }

        return $command;
    }

    /**
     * Environment for the child process: marks this as the one-shot recovery so a cache that
     * is still present (or recreated) fails instead of spawning another upgrade.
     *
     * @param  array<string, string|null>  $parentEnvironment
     * @return array<string, string|null>
     */
    public static function childProcessEnvironment(array $parentEnvironment = []): array
    {
        return [
            ...$parentEnvironment,
            self::RECOVERY_ENVIRONMENT_VARIABLE => '1',
        ];
    }

    /**
     * Whether this process is the recovery child (must not recurse).
     *
     * @param  array<string, string|null>|null  $environment
     */
    public static function isRecoveryAttempt(?array $environment = null): bool
    {
        $value = $environment[self::RECOVERY_ENVIRONMENT_VARIABLE]
            ?? $_ENV[self::RECOVERY_ENVIRONMENT_VARIABLE]
            ?? $_SERVER[self::RECOVERY_ENVIRONMENT_VARIABLE]
            ?? getenv(self::RECOVERY_ENVIRONMENT_VARIABLE);

        return $value === '1' || $value === 1 || $value === true;
    }

    /**
     * True only when the configuration cache file is gone.
     */
    public static function configurationCacheIsAbsent(string $cachedConfigurationPath): bool
    {
        return ! is_file($cachedConfigurationPath);
    }

    /**
     * Preserve a child exit status for the parent command (never collapse a non-zero to 1 when
     * the child already reported a specific code; treat a negative/unknown as failure).
     */
    public static function preserveExitCode(int $childExitCode): int
    {
        if ($childExitCode === 0) {
            return 0;
        }

        return $childExitCode > 0 ? $childExitCode : 1;
    }

    /**
     * argv for recaching in a fresh process (avoids the parent's stale container and Laravel's
     * `optimize` ignoring subcommand failures).
     *
     * @return list<list<string>>
     */
    public static function recacheCommands(string $phpBinary, ?string $environmentName = null): array
    {
        $commands = [];

        foreach (['config:cache', 'route:cache', 'event:cache', 'view:cache'] as $artisanCommand) {
            $argv = [$phpBinary, 'artisan', $artisanCommand, '--no-interaction'];

            if (is_string($environmentName) && $environmentName !== '') {
                $argv[] = '--env='.$environmentName;
            }

            $commands[] = $argv;
        }

        return $commands;
    }

    /**
     * Stream child output safely: keep operator and F2 repair lines on stdout; redact
     * database exception diagnostics on either channel so SQL bindings never reach deploy logs.
     */
    public static function sanitizeChildOutput(string $output): string
    {
        $redacted = preg_replace(
            [
                '/SQLSTATE\[[^\]]+\][^\n]*/i',
                '/\(Connection:\s*[^,]+,\s*SQL:[^)]+\)/i',
                '/\b(?:PDOException|QueryException)\b[^\n]*/i',
                '/\bbindings?\s*[:=]\s*\[[^\]]*\]/i',
            ],
            '[redacted database diagnostic]',
            $output,
        );

        return is_string($redacted) ? $redacted : $output;
    }
}
