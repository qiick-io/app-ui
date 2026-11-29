<?php

declare(strict_types=1);

/**
 * Behavioural regression tests for the shared upgrade helpers (app-ui #301 review).
 * Runs without Laravel: `php standards/php/upgrade/tests/behaviour.php`.
 *
 * Covers matching / stale / absent / ineffective-clear fingerprints, environment and base-path
 * scope, `--env` forwarding, recovery marker, exit-code preservation, and output sanitisation.
 */

$upgradeRoot = dirname(__DIR__);
$failed = 0;

require_once $upgradeRoot.'/ConfigFingerprintService.php';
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
    $first = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease);
    $second = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease);
    assertSame($first, $second, 'fingerprint should be stable');
    assertTrue(App\Services\Upgrade\ConfigFingerprintService::matches($first, $firstRelease), 'matches()');
});

it('includes nested config files in the fingerprint', function () use ($firstRelease): void {
    $before = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease);
    file_put_contents($firstRelease.'/config/nested/services.php', "<?php return ['api' => 'v2'];\n");
    $after = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease);
    assertTrue($before !== $after, 'nested config change must invalidate');
});

it('treats a changed environment file as stale', function () use ($firstRelease): void {
    $before = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease);
    file_put_contents($firstRelease.'/.env', "APP_ENV=staging\nDB_DATABASE=/tmp/other.sqlite\n");
    $after = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease);
    assertTrue($before !== $after, '.env change must invalidate');
    assertTrue(! App\Services\Upgrade\ConfigFingerprintService::matches($before, $firstRelease), 'matches() rejects env drift');
});

it('treats a moved release directory as stale even with identical sources', function () use ($firstRelease, $secondRelease): void {
    copy($firstRelease.'/config/app.php', $secondRelease.'/config/app.php');
    copy($firstRelease.'/config/nested/services.php', $secondRelease.'/config/nested/services.php');
    copy($firstRelease.'/composer.lock', $secondRelease.'/composer.lock');
    file_put_contents($secondRelease.'/.env', "APP_ENV=production\nDB_DATABASE=/same/relative.sqlite\n");
    file_put_contents($firstRelease.'/.env', "APP_ENV=production\nDB_DATABASE=/same/relative.sqlite\n");

    $first = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease);
    $second = App\Services\Upgrade\ConfigFingerprintService::current($secondRelease);
    assertTrue($first !== $second, 'base_path must be part of the fingerprint');
});

it('comment-only config edits conservatively invalidate the cache', function () use ($firstRelease): void {
    $before = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease);
    file_put_contents($firstRelease.'/config/app.php', "<?php // note\nreturn ['name' => 'demo'];\n");
    $after = App\Services\Upgrade\ConfigFingerprintService::current($firstRelease);
    assertTrue($before !== $after, 'comment-only edits invalidate');
});

it('purge removes the cache file and reports absence', function () use ($firstRelease): void {
    $cachePath = $firstRelease.'/bootstrap/cache/config.php';
    file_put_contents($cachePath, '<?php return [];');
    assertTrue(App\Services\Upgrade\ConfigFingerprintService::purgeCachedConfiguration($cachePath), 'purge');
    assertTrue(App\Services\Upgrade\StaleConfigurationCacheRecovery::configurationCacheIsAbsent($cachePath), 'absent');
});

it('ineffective clear is detected when the cache file remains', function () use ($firstRelease): void {
    $cachePath = $firstRelease.'/bootstrap/cache/sticky-config.php';
    file_put_contents($cachePath, '<?php return [];');
    assertTrue(! App\Services\Upgrade\StaleConfigurationCacheRecovery::configurationCacheIsAbsent($cachePath), 'still present');
});

it('forwards valued --env and boolean flags, excluding upstream sync', function (): void {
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
    assertSame('1', $environment[App\Services\Upgrade\StaleConfigurationCacheRecovery::RECOVERY_ENVIRONMENT_VARIABLE], 'marker');
    assertTrue(App\Services\Upgrade\StaleConfigurationCacheRecovery::isRecoveryAttempt($environment), 'isRecoveryAttempt');
    assertTrue(! App\Services\Upgrade\StaleConfigurationCacheRecovery::isRecoveryAttempt([]), 'absent marker');
});

it('preserves non-zero child exit statuses', function (): void {
    assertSame(0, App\Services\Upgrade\StaleConfigurationCacheRecovery::preserveExitCode(0), 'success');
    assertSame(42, App\Services\Upgrade\StaleConfigurationCacheRecovery::preserveExitCode(42), 'specific failure');
    assertSame(1, App\Services\Upgrade\StaleConfigurationCacheRecovery::preserveExitCode(-1), 'unknown');
});

it('recache commands run in a fresh process and forward --env', function (): void {
    $commands = App\Services\Upgrade\StaleConfigurationCacheRecovery::recacheCommands('/usr/bin/php', 'staging');
    assertSame(4, count($commands), 'four cache commands');
    assertSame(['/usr/bin/php', 'artisan', 'config:cache', '--no-interaction', '--env=staging'], $commands[0], 'config:cache');
    assertSame('view:cache', $commands[3][2], 'view:cache last');
});

it('redacts sensitive database diagnostics from child output', function (): void {
    $raw = "Running access:check…\nSQLSTATE[HY000]: General error (Connection: mysql, SQL: select * from users where email = secret@example.com bindings: [\"secret@example.com\"])\nFix: php artisan access:check\n";
    $safe = App\Services\Upgrade\StaleConfigurationCacheRecovery::sanitizeChildOutput($raw);
    assertTrue(! str_contains($safe, 'secret@example.com'), 'binding redacted');
    assertTrue(str_contains($safe, 'Running access:check…'), 'stdout operator line kept');
    assertTrue(str_contains($safe, 'Fix: php artisan access:check'), 'F2 repair kept');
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
