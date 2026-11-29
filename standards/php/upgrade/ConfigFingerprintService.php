<?php

declare(strict_types=1);

namespace App\Services\Upgrade;

/**
 * Fingerprint of the release's configuration sources: every `config/*.php` file and
 * `composer.lock` (the packages' merged defaults). The product's `config/<app>.php`
 * stores it as `config_fingerprint`, so a cached configuration carries the fingerprint
 * of the release that cached it. `<app>:upgrade` compares that value with the files on
 * disk to tell a cache built by this release's build step (Laravel Cloud, Docker, Forge
 * with `optimize`) from one left by the previous release — by content, never by file times.
 *
 * Copy from qiick-io/app-ui `standards/php/upgrade/` (see README.md there). Reference:
 * excubia-app `app/Services/Upgrade/ConfigFingerprintService.php`.
 */
class ConfigFingerprintService
{
    /**
     * SHA-256 of the sorted `config/*.php` files and `composer.lock`.
     */
    public static function current(): string
    {
        $sources = glob(base_path('config/*.php')) ?: [];
        sort($sources);
        $sources[] = base_path('composer.lock');
        $context = hash_init('sha256');

        foreach ($sources as $source) {
            if (is_file($source)) {
                hash_update($context, basename($source)."\0");
                hash_update_file($context, $source);
            }
        }

        return hash_final($context);
    }
}
