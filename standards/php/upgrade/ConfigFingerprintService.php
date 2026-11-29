<?php

declare(strict_types=1);

namespace App\Services\Upgrade;

/**
 * Fingerprint of the release's configuration sources and deploy context: every PHP file
 * under `config/` (nested included), `composer.lock`, the application base path, and the
 * `.env` file when present. The product's `config/<app>.php` stores it as `config_fingerprint`,
 * so a cached configuration carries the fingerprint of the release **and** environment that
 * cached it. `<app>:upgrade` compares that value with the files on disk to tell a cache built
 * by this release's build step (Laravel Cloud, Docker, Forge with `optimize`) from one left by
 * a previous release, a moved checkout, or a changed environment — by content, never by file times.
 *
 * Copy from qiick-io/app-ui `standards/php/upgrade/` (see README.md there). Reference behaviour:
 * excubia-app #560, hardened after the Codex review of app-ui #301.
 */
class ConfigFingerprintService
{
    /**
     * SHA-256 of the configuration sources and deploy context for `$applicationBasePath`
     * (defaults to `base_path()` when omitted).
     */
    public static function current(?string $applicationBasePath = null): string
    {
        $basePath = $applicationBasePath ?? base_path();
        $context = hash_init('sha256');

        hash_update($context, "base_path\0".$basePath."\0");

        foreach (self::configurationSourcePaths($basePath) as $source) {
            hash_update($context, self::relativeSourceKey($basePath, $source)."\0");
            hash_update_file($context, $source);
        }

        $environmentPath = $basePath.DIRECTORY_SEPARATOR.'.env';

        if (is_file($environmentPath)) {
            hash_update($context, ".env\0");
            hash_update_file($context, $environmentPath);
        }

        return hash_final($context);
    }

    /**
     * Whether a cached fingerprint still matches this release's sources and deploy context.
     */
    public static function matches(string $cachedFingerprint, ?string $applicationBasePath = null): bool
    {
        return hash_equals($cachedFingerprint, self::current($applicationBasePath));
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

    private static function relativeSourceKey(string $basePath, string $absolutePath): string
    {
        $prefix = $basePath.DIRECTORY_SEPARATOR;

        if (str_starts_with($absolutePath, $prefix)) {
            return substr($absolutePath, strlen($prefix));
        }

        return basename($absolutePath);
    }
}
