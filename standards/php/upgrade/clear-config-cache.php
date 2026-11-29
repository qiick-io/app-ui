<?php

declare(strict_types=1);

/**
 * Pre-bootstrap recovery when a stale `bootstrap/cache/config.php` prevents Artisan from
 * reaching `<app>:upgrade` (package F1 boot validation can fail before `handle()`).
 *
 * Usage from the product root:
 *
 *     php path/to/app-ui/standards/php/upgrade/clear-config-cache.php
 *     php path/to/app-ui/standards/php/upgrade/clear-config-cache.php /absolute/path/to/bootstrap/cache/config.php
 *
 * Or without this script: delete `bootstrap/cache/config.php`, or re-run with
 * `APP_CONFIG_CACHE` set to a non-existent path so Laravel does not load the stale cache.
 *
 * Exit 0 when the cache file is absent afterwards; 1 when it could not be removed.
 */

$cachedConfigurationPath = $argv[1] ?? (getcwd().DIRECTORY_SEPARATOR.'bootstrap'.DIRECTORY_SEPARATOR.'cache'.DIRECTORY_SEPARATOR.'config.php');

if (is_file($cachedConfigurationPath) && ! @unlink($cachedConfigurationPath)) {
    fwrite(STDERR, "Could not delete {$cachedConfigurationPath}\n");
    exit(1);
}

if (is_file($cachedConfigurationPath)) {
    fwrite(STDERR, "Configuration cache still present at {$cachedConfigurationPath}\n");
    exit(1);
}

fwrite(STDOUT, "Configuration cache absent at {$cachedConfigurationPath}\n");
exit(0);
