<?php

declare(strict_types=1);

namespace App\Services\Upgrade;

/**
 * Fingerprint of the release's configuration sources and deploy context: every PHP file
 * under `config/` (nested included), `composer.lock`, the application base path, the
 * selected environment identity, the base `.env` and selected `.env.{environment}` files,
 * and deployment-critical process environment values (so an injected `DB_*` / `APP_*`
 * override invalidates a matching source fingerprint). The product's `config/<app>.php`
 * stores it as `config_fingerprint`, so a cached configuration carries the fingerprint of
 * the release **and** environment that cached it.
 *
 * Copy from qiick-io/app-ui `standards/php/upgrade/` (see README.md there).
 */
class ConfigFingerprintService
{
    /**
     * SHA-256 of the configuration sources and deploy context for `$applicationBasePath`
     * and `$environmentName` (defaults to `base_path()` and the current app / APP_ENV).
     */
    public static function current(?string $applicationBasePath = null, ?string $environmentName = null): string
    {
        $basePath = $applicationBasePath ?? base_path();
        $environment = self::environmentIdentity($environmentName);
        $context = hash_init('sha256');

        hash_update($context, "base_path\0".$basePath."\0");
        hash_update($context, "environment\0".$environment."\0");

        foreach (self::configurationSourcePaths($basePath) as $source) {
            hash_update($context, self::relativeSourceKey($basePath, $source)."\0");
            hash_update_file($context, $source);
        }

        foreach (self::environmentFilePaths($basePath, $environment) as $environmentPath) {
            hash_update($context, self::relativeSourceKey($basePath, $environmentPath)."\0");
            hash_update_file($context, $environmentPath);
        }

        foreach (self::deployCriticalProcessVariables() as $name => $value) {
            hash_update($context, "process:{$name}\0{$value}\0");
        }

        return hash_final($context);
    }

    /**
     * The environment name Laravel would select for this process (`--env` / `APP_ENV` /
     * `app()->environment()`), used both in the fingerprint and when comparing a cache hit.
     */
    public static function environmentIdentity(?string $environmentName = null): string
    {
        if (is_string($environmentName) && $environmentName !== '') {
            return $environmentName;
        }

        if (function_exists('app')) {
            try {
                $application = app();

                if (is_object($application) && method_exists($application, 'environment')) {
                    $resolved = $application->environment();

                    if (is_string($resolved) && $resolved !== '') {
                        return $resolved;
                    }
                }
            } catch (\Throwable) {
                // Fall through to process environment when the container is unavailable.
            }
        }

        $fromProcess = getenv('APP_ENV');

        return is_string($fromProcess) && $fromProcess !== '' ? $fromProcess : 'production';
    }

    /**
     * Whether a cached fingerprint still matches this release's sources and the selected
     * deploy context (environment file, identity and injected process variables).
     */
    public static function matches(
        string $cachedFingerprint,
        ?string $applicationBasePath = null,
        ?string $environmentName = null,
    ): bool {
        return hash_equals($cachedFingerprint, self::current($applicationBasePath, $environmentName));
    }

    /**
     * Deletes the configuration cache file at `$cachedConfigurationPath` (defaults to Laravel's
     * usual `bootstrap/cache/config.php`). Returns true only when the path is absent afterwards.
     * Safe to call before the framework boots (see `clear-config-cache.php`).
     */
    public static function purgeCachedConfiguration(?string $cachedConfigurationPath = null): bool
    {
        $path = $cachedConfigurationPath ?? (base_path('bootstrap/cache/config.php'));

        if (is_file($path) && ! @unlink($path)) {
            return false;
        }

        return ! is_file($path);
    }

    /**
     * Sorted absolute paths of every `*.php` file under `config/` plus `composer.lock`.
     *
     * @return list<string>
     */
    public static function configurationSourcePaths(string $basePath): array
    {
        $sources = [];
        $configRoot = $basePath.DIRECTORY_SEPARATOR.'config';

        if (is_dir($configRoot)) {
            $iterator = new \RecursiveIteratorIterator(
                new \RecursiveDirectoryIterator($configRoot, \FilesystemIterator::SKIP_DOTS),
            );

            foreach ($iterator as $fileInfo) {
                if ($fileInfo->isFile() && str_ends_with(strtolower($fileInfo->getFilename()), '.php')) {
                    $sources[] = $fileInfo->getPathname();
                }
            }
        }

        $lockPath = $basePath.DIRECTORY_SEPARATOR.'composer.lock';

        if (is_file($lockPath)) {
            $sources[] = $lockPath;
        }

        sort($sources);

        return $sources;
    }

    /**
     * Environment files Laravel loads for `$environment`: always `.env` when present, plus
     * `.env.{environment}` when that file exists.
     *
     * @return list<string>
     */
    public static function environmentFilePaths(string $basePath, string $environment): array
    {
        $paths = [];
        $baseEnvironmentPath = $basePath.DIRECTORY_SEPARATOR.'.env';

        if (is_file($baseEnvironmentPath)) {
            $paths[] = $baseEnvironmentPath;
        }

        if ($environment !== '') {
            $selectedEnvironmentPath = $basePath.DIRECTORY_SEPARATOR.'.env.'.$environment;

            if (is_file($selectedEnvironmentPath)) {
                $paths[] = $selectedEnvironmentPath;
            }
        }

        return $paths;
    }

    /**
     * Process environment values that override `.env` on a cold boot and must invalidate a
     * cache hit when they change (database, app, cache, filesystem, queue, mail, session, log).
     *
     * @param  array<string, mixed>|null  $processEnvironment
     * @return array<string, string>
     */
    public static function deployCriticalProcessVariables(?array $processEnvironment = null): array
    {
        $processEnvironment ??= array_merge($_ENV, $_SERVER);
        $variables = [];

        foreach ($processEnvironment as $name => $value) {
            if (! is_string($name) || (! is_string($value) && ! is_numeric($value))) {
                continue;
            }

            if (! preg_match('/^(?:APP_|DB_|CACHE_|REDIS_|FILESYSTEM_|MAIL_|QUEUE_|SESSION_|LOG_)/', $name)) {
                continue;
            }

            $variables[$name] = (string) $value;
        }

        ksort($variables);

        return $variables;
    }

    private static function relativeSourceKey(string $basePath, string $absolutePath): string
    {
        $prefix = $basePath.DIRECTORY_SEPARATOR;

        if (str_starts_with($absolutePath, $prefix)) {
            return substr($absolutePath, strlen($prefix));
        }

        return basename($absolutePath);
    }
}
