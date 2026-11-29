<?php

declare(strict_types=1);

/**
 * Behavioural regression tests for the clear-first upgrade helpers (app-ui #301 r3).
 * Runs without Laravel: `php standards/php/upgrade/tests/behaviour.php`.
 */

$upgradeRoot = dirname(__DIR__);
$failed = 0;

require_once $upgradeRoot.'/ConfigurationCache.php';
require_once $upgradeRoot.'/ChildOutputSanitizer.php';
require_once $upgradeRoot.'/UpgradeCacheWorkflow.php';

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
    mkdir($root.'/bootstrap/cache', 0777, true);
    file_put_contents($root.'/bootstrap/cache/config.php', "<?php return ['app' => ['env' => 'production']];\n");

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

it('purge removes the cache file and reports absence', function () use ($firstRelease): void {
    $cachePath = $firstRelease.'/bootstrap/cache/config.php';
    assertTrue(is_file($cachePath), 'fixture cache present');
    assertTrue(App\Services\Upgrade\ConfigurationCache::purge($cachePath), 'purge');
    assertTrue(App\Services\Upgrade\ConfigurationCache::isAbsent($cachePath), 'absent');
    assertTrue(App\Services\Upgrade\ConfigurationCache::purge($cachePath), 'purge of absent path stays true');
});

it('forwards valued --env and boolean flags only when the operator passed them', function (): void {
    $withEnv = App\Services\Upgrade\UpgradeCacheWorkflow::buildUpgradeCommand(
        '/usr/bin/php',
        'demo:upgrade',
        ['force', 'no-migrate'],
        fn (string $option) => $option === 'force',
        fn (string $option, bool $onlyParams) => $option === '--env',
        fn (string $option, mixed $default, bool $onlyParams) => 'staging',
    );

    assertSame(
        ['/usr/bin/php', 'artisan', 'demo:upgrade', '--no-interaction', '--env=staging', '--force'],
        $withEnv,
        'explicit --env argv',
    );

    $withoutEnv = App\Services\Upgrade\UpgradeCacheWorkflow::buildUpgradeCommand(
        '/usr/bin/php',
        'demo:upgrade',
        ['force'],
        fn (string $option) => false,
        fn (string $option, bool $onlyParams) => false,
        fn (string $option, mixed $default, bool $onlyParams) => $default,
    );

    assertSame(
        ['/usr/bin/php', 'artisan', 'demo:upgrade', '--no-interaction'],
        $withoutEnv,
        'absent --env must not synthesise an environment',
    );
});

it('never synthesises --env from APP_ENV when the CLI flag is absent', function (): void {
    $environment = App\Services\Upgrade\UpgradeCacheWorkflow::explicitCliEnvironment(
        fn (string $option, bool $onlyParams) => false,
        fn (string $option, mixed $default, bool $onlyParams) => 'production',
    );

    assertSame(null, $environment, 'no CLI --env');
});

it('marks the worker environment and rebuild flag without inventing APP_ENV', function (): void {
    $environment = App\Services\Upgrade\UpgradeCacheWorkflow::workerEnvironment(
        true,
        ['APP_ENV' => 'staging', 'PATH' => '/usr/bin'],
    );

    assertSame('1', $environment[App\Services\Upgrade\UpgradeCacheWorkflow::WORKER_ENVIRONMENT_VARIABLE], 'worker marker');
    assertSame('1', $environment[App\Services\Upgrade\UpgradeCacheWorkflow::HAD_CONFIG_CACHE_ENVIRONMENT_VARIABLE], 'had-cache marker');
    assertSame('staging', $environment['APP_ENV'], 'parent APP_ENV inherited unchanged');
    assertTrue(App\Services\Upgrade\UpgradeCacheWorkflow::isCacheWorker($environment), 'isCacheWorker');
    assertTrue(App\Services\Upgrade\UpgradeCacheWorkflow::shouldRebuildConfigurationCache($environment), 'shouldRebuild');
    assertTrue(! App\Services\Upgrade\UpgradeCacheWorkflow::isCacheWorker([]), 'absent worker marker');
    assertTrue(! App\Services\Upgrade\UpgradeCacheWorkflow::shouldRebuildConfigurationCache([
        App\Services\Upgrade\UpgradeCacheWorkflow::HAD_CONFIG_CACHE_ENVIRONMENT_VARIABLE => '0',
    ]), 'had-cache=0 means no rebuild');
});

it('preserves non-zero child exit statuses', function (): void {
    assertSame(0, App\Services\Upgrade\UpgradeCacheWorkflow::preserveExitCode(0), 'success');
    assertSame(42, App\Services\Upgrade\UpgradeCacheWorkflow::preserveExitCode(42), 'upgrade child failure');
    assertSame(23, App\Services\Upgrade\UpgradeCacheWorkflow::preserveExitCode(23), 'view:cache failure');
    assertSame(1, App\Services\Upgrade\UpgradeCacheWorkflow::preserveExitCode(-1), 'negative becomes 1');
});

it('recache and config:clear commands forward CLI --env only when present', function (): void {
    $withEnv = App\Services\Upgrade\UpgradeCacheWorkflow::recacheCommands('/usr/bin/php', 'staging');
    assertSame(4, count($withEnv), 'four cache commands');
    assertSame(['/usr/bin/php', 'artisan', 'config:cache', '--no-interaction', '--env=staging'], $withEnv[0], 'config:cache');
    assertSame('view:cache', $withEnv[3][2], 'view:cache last');

    $withoutEnv = App\Services\Upgrade\UpgradeCacheWorkflow::recacheCommands('/usr/bin/php', null);
    assertSame(['/usr/bin/php', 'artisan', 'config:cache', '--no-interaction'], $withoutEnv[0], 'no synthesised env');

    assertSame(
        ['/usr/bin/php', 'artisan', 'config:clear', '--no-interaction'],
        App\Services\Upgrade\UpgradeCacheWorkflow::configClearCommand('/usr/bin/php', null),
        'config:clear without env',
    );
    assertSame(
        ['/usr/bin/php', 'artisan', 'config:clear', '--no-interaction', '--env=staging'],
        App\Services\Upgrade\UpgradeCacheWorkflow::configClearCommand('/usr/bin/php', 'staging'),
        'config:clear with explicit env',
    );
});

it('allowlists operator lines and drops SQL diagnostics including The- continuations', function (): void {
    $sanitizer = App\Services\Upgrade\UpgradeCacheWorkflow::createOutputSanitizer();
    $safe = $sanitizer->push("Running access:check…\n");
    $safe .= $sanitizer->push("SQLSTATE[HY000]: General error (Connection: mysql, SQL: select * from users where email = ?)\n");
    $safe .= $sanitizer->push("Bindings: [\n");
    $safe .= $sanitizer->push("  \"secret@example.com\",\n");
    $safe .= $sanitizer->push("  \"The users table is locked\"\n");
    $safe .= $sanitizer->push("]\n");
    $safe .= $sanitizer->push("The users table is locked\n");
    $safe .= $sanitizer->push("Fix: php artisan access:check\n");
    $safe .= $sanitizer->push("The configuration was cached at the start of this upgrade: cleared it and continuing in a fresh process.\n");
    $safe .= $sanitizer->push("Caching the configuration, routes, events and views again in a fresh process…\n");
    $safe .= $sanitizer->finish();

    assertTrue(! str_contains($safe, 'secret@example.com'), 'binding redacted');
    assertTrue(! str_contains($safe, 'SQLSTATE'), 'SQLSTATE dropped');
    assertTrue(! str_contains($safe, 'The users table is locked'), 'SQL continuation starting with The dropped');
    assertTrue(str_contains($safe, 'Running access:check…'), 'operator line kept');
    assertTrue(str_contains($safe, 'Fix: php artisan access:check'), 'F2 repair kept');
    assertTrue(str_contains($safe, 'The configuration was cached'), 'operator configuration message kept');
    assertTrue(str_contains($safe, 'Caching the configuration'), 'caching progress kept');
    assertTrue(! str_contains($safe, '[redacted'), 'allowlist drops lines; no placeholder heuristic');
});

it('drops a QueryException line that embeds php artisan mid-line', function (): void {
    $raw = "QueryException: SQLSTATE[HY000] (SQL: select 1) see php artisan migrate --pretend\n";
    $safe = App\Services\Upgrade\ChildOutputSanitizer::filter($raw);
    assertTrue($safe === '', 'mid-line artisan in a diagnostic must not pass the allowlist');
});

it('clear-config-cache.php removes a pre-bootstrap cache file', function () use ($firstRelease, $upgradeRoot): void {
    $cachePath = $firstRelease.'/bootstrap/cache/config.php';
    file_put_contents($cachePath, '<?php return [];');
    $command = escapeshellarg(PHP_BINARY).' '.escapeshellarg($upgradeRoot.'/clear-config-cache.php').' '.escapeshellarg($cachePath);
    exec($command, $output, $exitCode);
    assertSame(0, $exitCode, 'script exit');
    assertTrue(! is_file($cachePath), 'cache gone');
});

it('documents the clear-first success path: no rebuild without had-cache, rebuild argv without synthesised env', function (): void {
    // Parent without a cache: worker markers stay off → finishUpgradeConfigurationCache is a no-op.
    assertTrue(
        ! App\Services\Upgrade\UpgradeCacheWorkflow::shouldRebuildConfigurationCache([]),
        'cold upgrade skips rebuild',
    );

    // Parent that booted from a cache re-executes a worker with the had-cache marker; rebuild
    // children inherit the process environment and only get --env when the operator passed it.
    $worker = App\Services\Upgrade\UpgradeCacheWorkflow::workerEnvironment(true);
    assertTrue(App\Services\Upgrade\UpgradeCacheWorkflow::shouldRebuildConfigurationCache($worker), 'worker rebuilds');

    $recacheWithoutCliEnv = App\Services\Upgrade\UpgradeCacheWorkflow::recacheCommands('/usr/bin/php', null);
    foreach ($recacheWithoutCliEnv as $command) {
        assertTrue(! in_array('--env=production', $command, true), 'must not invent --env=production after APP_ENV switch');
        assertTrue(! in_array('--env=staging', $command, true), 'must not invent --env=staging either');
    }
});

removeTree($firstRelease);

if ($failed > 0) {
    fwrite(STDERR, "behaviour: {$failed} failed\n");
    exit(1);
}

fwrite(STDOUT, "behaviour: ok\n");
exit(0);
