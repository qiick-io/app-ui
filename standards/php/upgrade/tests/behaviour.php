<?php

declare(strict_types=1);

/**
 * Behavioural regression tests for the shared upgrade helpers (app-ui #301 r2 review).
 * Runs without Laravel: `php standards/php/upgrade/tests/behaviour.php`.
 */

$upgradeRoot = dirname(__DIR__);
$failed = 0;

require_once $upgradeRoot.'/ConfigFingerprintService.php';
require_once $upgradeRoot.'/ChildOutputSanitizer.php';
require_once $upgradeRoot.'/StaleConfigurationCacheRecovery.php';

/**
 * @param  callable(): void  $assertion
 */
function it(string $name, callable $assertion): void
{
    global $failed;

    try {
        $assertion();
        fwrite(STDOUT, "ok - {$name}\n");
    } catch (Throwable $exception) {
        $failed++;
        fwrite(STDERR, "not ok - {$name}\n  {$exception->getMessage()}\n");
    }
}

function assertTrue(bool $condition, string $message): void
{
    if (! $condition) {
        throw new RuntimeException($message);
    }
}

function assertSame(mixed $expected, mixed $actual, string $message): void
{
    if ($expected !== $actual) {
        throw new RuntimeException($message.' (expected '.var_export($expected, true).', got '.var_export($actual, true).')');
    }
}

function makeRelease(string $prefix): string
{
    $root = sys_get_temp_dir().DIRECTORY_SEPARATOR.$prefix.'-'.bin2hex(random_bytes(4));
    mkdir($root.'/config/nested', 0777, true);
    mkdir($root.'/bootstrap/cache', 0777, true);
    file_put_contents($root.'/config/app.php', "<?php return ['name' => 'demo'];\n");
    file_put_contents($root.'/config/nested/services.php', "<?php return ['api' => 'v1'];\n");
    file_put_contents($root.'/composer.lock', "{\"content-hash\": \"abc\"}\n");
    file_put_contents($root.'/.env', "APP_ENV=production\nDB_DATABASE={$root}/database/app.sqlite\n");
    file_put_contents($root.'/.env.staging', "APP_ENV=staging\nDB_DATABASE={$root}/database/staging.sqlite\n");

    return $root;
}

function removeTree(string $root): void
{
    if (! is_dir($root)) {
        return;
    }

    $iterator = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS),
        RecursiveIteratorIterator::CHILD_FIRST,
    );

    foreach ($iterator as $fileInfo) {
        $fileInfo->isDir() ? rmdir($fileInfo->getPathname()) : unlink($fileInfo->getPathname());
    }

    rmdir($root);
}

$firstRelease = makeRelease('qiick-upgrade-a');
$secondRelease = makeRelease('qiick-upgrade-b');

it('fingerprints are stable for the same release context', function () use ($firstRelease): void {
    $first = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease, 'production');
    $second = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease, 'production');
    assertSame($first, $second, 'fingerprint should be stable');
    assertTrue(App\Services\Upgrade\ConfigFingerprintService::matches($first, $firstRelease, 'production'), 'matches()');
});

it('treats a changed selected environment file as stale', function () use ($firstRelease): void {
    $before = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease, 'staging');
    file_put_contents($firstRelease.'/.env.staging', "APP_ENV=staging\nDB_DATABASE=/tmp/other-staging.sqlite\n");
    $after = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease, 'staging');
    assertTrue($before !== $after, '.env.staging change must invalidate');
    assertTrue(! App\Services\Upgrade\ConfigFingerprintService::matches($before, $firstRelease, 'staging'), 'matches rejects staging drift');
});

it('treats a cache built for the default environment as stale under --env staging', function () use ($firstRelease): void {
    $production = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease, 'production');
    $staging = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease, 'staging');
    assertTrue($production !== $staging, 'environment identity must differ');
    assertTrue(! App\Services\Upgrade\ConfigFingerprintService::matches($production, $firstRelease, 'staging'), 'staging must not keep production cache');
});

it('treats injected deploy-critical process variables as stale', function () use ($firstRelease): void {
    $before = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease, 'production');
    $withOverride = App\Services\Upgrade\ConfigFingerprintService::deployCriticalProcessVariables([
        'APP_ENV' => 'production',
        'DB_DATABASE' => '/injected/override.sqlite',
        'PATH' => '/usr/bin',
    ]);
    assertTrue(isset($withOverride['DB_DATABASE']), 'DB_DATABASE is critical');
    assertTrue(! isset($withOverride['PATH']), 'PATH is not critical');

    $context = hash_init('sha256');
    // Recompute manually is hard; instead compare current() while temporarily setting env.
    $previous = getenv('DB_DATABASE');
    putenv('DB_DATABASE=/injected/override.sqlite');
    $_ENV['DB_DATABASE'] = '/injected/override.sqlite';
    $_SERVER['DB_DATABASE'] = '/injected/override.sqlite';
    $after = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease, 'production');

    if ($previous === false) {
        putenv('DB_DATABASE');
        unset($_ENV['DB_DATABASE'], $_SERVER['DB_DATABASE']);
    } else {
        putenv('DB_DATABASE='.$previous);
        $_ENV['DB_DATABASE'] = $previous;
        $_SERVER['DB_DATABASE'] = $previous;
    }

    assertTrue($before !== $after, 'injected DB_DATABASE must invalidate');
});

it('includes nested config files in the fingerprint', function () use ($firstRelease): void {
    $before = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease, 'production');
    file_put_contents($firstRelease.'/config/nested/services.php', "<?php return ['api' => 'v2'];\n");
    $after = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease, 'production');
    assertTrue($before !== $after, 'nested config change must invalidate');
});

it('treats a moved release directory as stale even with identical sources', function () use ($firstRelease, $secondRelease): void {
    copy($firstRelease.'/config/app.php', $secondRelease.'/config/app.php');
    copy($firstRelease.'/config/nested/services.php', $secondRelease.'/config/nested/services.php');
    copy($firstRelease.'/composer.lock', $secondRelease.'/composer.lock');
    file_put_contents($secondRelease.'/.env', "APP_ENV=production\nDB_DATABASE=/same/relative.sqlite\n");
    file_put_contents($firstRelease.'/.env', "APP_ENV=production\nDB_DATABASE=/same/relative.sqlite\n");

    $first = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease, 'production');
    $second = App\Services\Upgrade\ConfigFingerprintService::current($secondRelease, 'production');
    assertTrue($first !== $second, 'base_path must be part of the fingerprint');
});

it('purge removes the cache file and reports absence', function () use ($firstRelease): void {
    $cachePath = $firstRelease.'/bootstrap/cache/config.php';
    file_put_contents($cachePath, '<?php return [];');
    assertTrue(App\Services\Upgrade\ConfigFingerprintService::purgeCachedConfiguration($cachePath), 'purge');
    assertTrue(App\Services\Upgrade\StaleConfigurationCacheRecovery::configurationCacheIsAbsent($cachePath), 'absent');
});

it('forwards valued --env and boolean flags', function (): void {
    $command = App\Services\Upgrade\StaleConfigurationCacheRecovery::buildRerunCommand(
        '/usr/bin/php',
        'demo:upgrade',
        ['force', 'no-migrate'],
        fn (string $option) => $option === 'force',
        fn (string $option, bool $onlyParams) => $option === '--env',
        fn (string $option, mixed $default, bool $onlyParams) => 'staging',
    );

    assertSame(
        ['/usr/bin/php', 'artisan', 'demo:upgrade', '--no-interaction', '--env=staging', '--force'],
        $command,
        'rerun argv',
    );
});

it('marks the child environment as a one-shot recovery', function (): void {
    $environment = App\Services\Upgrade\StaleConfigurationCacheRecovery::childProcessEnvironment(['APP_ENV' => 'production']);
    assertTrue(App\Services\Upgrade\StaleConfigurationCacheRecovery::isRecoveryAttempt($environment), 'isRecoveryAttempt');
    assertTrue(! App\Services\Upgrade\StaleConfigurationCacheRecovery::isRecoveryAttempt([]), 'absent marker');
});

it('preserves non-zero child exit statuses', function (): void {
    assertSame(0, App\Services\Upgrade\StaleConfigurationCacheRecovery::preserveExitCode(0), 'success');
    assertSame(42, App\Services\Upgrade\StaleConfigurationCacheRecovery::preserveExitCode(42), 'specific failure');
    assertSame(23, App\Services\Upgrade\StaleConfigurationCacheRecovery::preserveExitCode(23), 'view:cache failure');
});

it('recache commands run in a fresh process and forward --env', function (): void {
    $commands = App\Services\Upgrade\StaleConfigurationCacheRecovery::recacheCommands('/usr/bin/php', 'staging');
    assertSame(4, count($commands), 'four cache commands');
    assertSame(['/usr/bin/php', 'artisan', 'config:cache', '--no-interaction', '--env=staging'], $commands[0], 'config:cache');
    assertSame('view:cache', $commands[3][2], 'view:cache last');
});

it('redacts wrapped multi-line database diagnostics across chunks', function (): void {
    $sanitizer = App\Services\Upgrade\StaleConfigurationCacheRecovery::createOutputSanitizer();
    $safe = $sanitizer->push("Running access:check…\n");
    $safe .= $sanitizer->push("SQLSTATE[HY000]: General error (Connection: mysql, SQL: select * from users where email = ?)\n");
    $safe .= $sanitizer->push("Bindings: [\"secret@example.com\"]\n");
    $safe .= $sanitizer->push("Fix: php artisan access:check\n");
    $safe .= $sanitizer->finish();

    assertTrue(! str_contains($safe, 'secret@example.com'), 'binding redacted');
    assertTrue(str_contains($safe, 'Running access:check…'), 'operator line kept');
    assertTrue(str_contains($safe, 'Fix: php artisan access:check'), 'F2 repair kept');
    assertTrue(substr_count($safe, '[redacted database diagnostic]') >= 2, 'both diagnostic lines redacted');
});

it('redacts unstyled single-line QueryException output', function (): void {
    $raw = "QueryException: SQLSTATE[HY000] (Connection: mysql, SQL: select 1 bindings: [\"secret@example.com\"])\n";
    $safe = App\Services\Upgrade\StaleConfigurationCacheRecovery::sanitizeChildOutput($raw);
    assertTrue(! str_contains($safe, 'secret@example.com'), 'binding redacted');
    assertTrue(str_contains($safe, '[redacted database diagnostic]'), 'placeholder present');
});

it('clear-config-cache.php removes a pre-bootstrap cache file', function () use ($firstRelease, $upgradeRoot): void {
    $cachePath = $firstRelease.'/bootstrap/cache/config.php';
    file_put_contents($cachePath, '<?php return [];');
    $command = escapeshellarg(PHP_BINARY).' '.escapeshellarg($upgradeRoot.'/clear-config-cache.php').' '.escapeshellarg($cachePath);
    exec($command, $output, $exitCode);
    assertSame(0, $exitCode, 'script exit');
    assertTrue(! is_file($cachePath), 'cache gone');
});

removeTree($firstRelease);
removeTree($secondRelease);

if ($failed > 0) {
    fwrite(STDERR, "behaviour: {$failed} failed\n");
    exit(1);
}

fwrite(STDOUT, "behaviour: ok\n");
exit(0);
