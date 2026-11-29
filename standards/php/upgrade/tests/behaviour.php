<?php

declare(strict_types=1);

/**
 * Behavioural regression tests for the clear-first upgrade helpers (app-ui #301 r4).
 * Runs without Laravel: `php standards/php/upgrade/tests/behaviour.php`.
 */

$upgradeRoot = dirname(__DIR__);
$failed = 0;

require_once $upgradeRoot.'/ConfigurationCache.php';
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

it('always pins --env on the upgrade worker argv from the resolved environment', function (): void {
    $command = App\Services\Upgrade\UpgradeCacheWorkflow::buildUpgradeCommand(
        '/usr/bin/php',
        'demo:upgrade',
        ['force', 'no-migrate'],
        fn (string $option) => $option === 'force',
        'production',
    );

    assertSame(
        ['/usr/bin/php', 'artisan', 'demo:upgrade', '--no-interaction', '--env=production', '--force'],
        $command,
        'resolved env is always forwarded',
    );
});

it('prefers an explicit CLI --env when pinning children', function (): void {
    assertSame(
        'staging',
        App\Services\Upgrade\UpgradeCacheWorkflow::pinChildEnvironment('staging', 'production'),
        'CLI wins',
    );
    assertSame(
        'production',
        App\Services\Upgrade\UpgradeCacheWorkflow::pinChildEnvironment(null, 'production'),
        'resolved Laravel env when CLI absent',
    );
});

it('marks the worker with had-cache and pinned environment', function (): void {
    $environment = App\Services\Upgrade\UpgradeCacheWorkflow::workerEnvironment(
        true,
        'production',
        ['PATH' => '/usr/bin'],
    );

    assertSame('1', $environment[App\Services\Upgrade\UpgradeCacheWorkflow::WORKER_ENVIRONMENT_VARIABLE], 'worker marker');
    assertSame('1', $environment[App\Services\Upgrade\UpgradeCacheWorkflow::HAD_CONFIG_CACHE_ENVIRONMENT_VARIABLE], 'had-cache');
    assertSame('production', $environment[App\Services\Upgrade\UpgradeCacheWorkflow::PINNED_ENVIRONMENT_VARIABLE], 'pinned');
    assertTrue(App\Services\Upgrade\UpgradeCacheWorkflow::isCacheWorker($environment), 'isCacheWorker');
    assertTrue(App\Services\Upgrade\UpgradeCacheWorkflow::shouldRebuildConfigurationCache($environment), 'shouldRebuild');
    assertSame('production', App\Services\Upgrade\UpgradeCacheWorkflow::pinnedEnvironment($environment), 'read pin');
});

it('refuses recache when the pinned environment differs from the current process', function (): void {
    assertTrue(
        App\Services\Upgrade\UpgradeCacheWorkflow::canRecacheWithPinnedEnvironment('production', 'production'),
        'matching pin',
    );
    assertTrue(
        ! App\Services\Upgrade\UpgradeCacheWorkflow::canRecacheWithPinnedEnvironment('production', 'staging'),
        'dotenv-only APP_ENV drift must refuse',
    );
    assertTrue(
        ! App\Services\Upgrade\UpgradeCacheWorkflow::canRecacheWithPinnedEnvironment(null, 'production'),
        'missing pin refuses',
    );
});

it('preserves non-zero child exit statuses', function (): void {
    assertSame(0, App\Services\Upgrade\UpgradeCacheWorkflow::preserveExitCode(0), 'success');
    assertSame(42, App\Services\Upgrade\UpgradeCacheWorkflow::preserveExitCode(42), 'upgrade child failure');
    assertSame(23, App\Services\Upgrade\UpgradeCacheWorkflow::preserveExitCode(23), 'view:cache failure');
    assertSame(1, App\Services\Upgrade\UpgradeCacheWorkflow::preserveExitCode(-1), 'negative becomes 1');
});

it('recache and config:clear commands always forward the pinned --env', function (): void {
    $commands = App\Services\Upgrade\UpgradeCacheWorkflow::recacheCommands('/usr/bin/php', 'production');
    assertSame(4, count($commands), 'four cache commands');
    assertSame(
        ['/usr/bin/php', 'artisan', 'config:cache', '--no-interaction', '--env=production'],
        $commands[0],
        'config:cache pinned',
    );
    assertSame('view:cache', $commands[3][2], 'view:cache last');

    assertSame(
        ['/usr/bin/php', 'artisan', 'config:clear', '--no-interaction', '--env=staging'],
        App\Services\Upgrade\UpgradeCacheWorkflow::configClearCommand('/usr/bin/php', 'staging'),
        'config:clear pinned',
    );
});

it('clear-config-cache.php removes a pre-bootstrap cache file', function () use ($firstRelease, $upgradeRoot): void {
    $cachePath = $firstRelease.'/bootstrap/cache/config.php';
    file_put_contents($cachePath, '<?php return [];');
    $command = escapeshellarg(PHP_BINARY).' '.escapeshellarg($upgradeRoot.'/clear-config-cache.php').' '.escapeshellarg($cachePath);
    exec($command, $output, $exitCode);
    assertSame(0, $exitCode, 'script exit');
    assertTrue(! is_file($cachePath), 'cache gone');
});

it('accepts the documented handle() success wiring', function (): void {
    $handleBody = <<<'PHP'
        if (($exitCode = $this->beginUpgradeWithFreshConfiguration()) !== null) {
            return $exitCode;
        }
        $this->call('migrate');
        $this->call('optimize:clear');
        if (($exitCode = $this->finishUpgradeConfigurationCache()) !== self::SUCCESS) {
            return $exitCode;
        }
        $this->call('queue:restart');
        return self::SUCCESS;
    PHP;

    assertSame([], App\Services\Upgrade\UpgradeCacheWorkflow::validateHandleWiring($handleBody), 'valid wiring');
});

it('rejects migrate before the guard and an unreachable queue:restart', function (): void {
    $broken = <<<'PHP'
        $this->call('migrate');
        $this->beginUpgradeWithFreshConfiguration();
        return $this->finishUpgradeConfigurationCache();
        $this->call('queue:restart');
    PHP;

    $errors = App\Services\Upgrade\UpgradeCacheWorkflow::validateHandleWiring($broken);
    assertTrue(count($errors) >= 3, 'multiple wiring defects');
    assertTrue(
        (bool) array_filter($errors, fn (string $error) => str_contains($error, 'migrate before begin')),
        'migrate-before-guard',
    );
    assertTrue(
        (bool) array_filter($errors, fn (string $error) => str_contains($error, 'non-null')),
        'ignored begin result',
    );
    assertTrue(
        (bool) array_filter(
            $errors,
            fn (string $error) => str_contains($error, 'only on failure') || str_contains($error, 'unreachable'),
        ),
        'unreachable queue:restart',
    );
});

it('documents cold vs cached rebuild markers', function (): void {
    assertTrue(
        ! App\Services\Upgrade\UpgradeCacheWorkflow::shouldRebuildConfigurationCache([]),
        'cold upgrade skips rebuild',
    );
    $worker = App\Services\Upgrade\UpgradeCacheWorkflow::workerEnvironment(true, 'production');
    assertTrue(App\Services\Upgrade\UpgradeCacheWorkflow::shouldRebuildConfigurationCache($worker), 'worker rebuilds');
});

removeTree($firstRelease);

if ($failed > 0) {
    fwrite(STDERR, "behaviour: {$failed} failed\n");
    exit(1);
}

fwrite(STDOUT, "behaviour: ok\n");
exit(0);
