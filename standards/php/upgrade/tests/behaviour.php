<?php

declare(strict_types=1);

/**
 * Behavioural regression tests for the clear-first upgrade helpers (app-ui #301 r6).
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
});

it('target environment prefers CLI --env then process APP_ENV, never a cached name', function (): void {
    assertSame(
        'staging',
        App\Services\Upgrade\UpgradeCacheWorkflow::targetEnvironment('staging', 'production'),
        'CLI wins',
    );
    assertSame(
        'staging',
        App\Services\Upgrade\UpgradeCacheWorkflow::targetEnvironment(null, 'staging'),
        'process APP_ENV',
    );
    assertSame(
        null,
        App\Services\Upgrade\UpgradeCacheWorkflow::targetEnvironment(null, null),
        'no synthesised env',
    );
});

it('detects disagreement between process/CLI target and cached environment', function (): void {
    assertTrue(
        App\Services\Upgrade\UpgradeCacheWorkflow::environmentDisagrees('staging', 'production'),
        'exported APP_ENV vs production cache',
    );
    assertTrue(
        ! App\Services\Upgrade\UpgradeCacheWorkflow::environmentDisagrees(null, 'production'),
        'no target means no disagreement',
    );
});

it('forwards --env only when a target is set', function (): void {
    $withTarget = App\Services\Upgrade\UpgradeCacheWorkflow::buildUpgradeCommand(
        '/usr/bin/php',
        'demo:upgrade',
        ['force'],
        fn (string $option) => $option === 'force',
        'staging',
    );
    assertSame(
        ['/usr/bin/php', 'artisan', 'demo:upgrade', '--no-interaction', '--env=staging', '--force'],
        $withTarget,
        'with target',
    );

    $withoutTarget = App\Services\Upgrade\UpgradeCacheWorkflow::buildUpgradeCommand(
        '/usr/bin/php',
        'demo:upgrade',
        [],
        fn (string $option) => false,
        null,
    );
    assertSame(
        ['/usr/bin/php', 'artisan', 'demo:upgrade', '--no-interaction'],
        $withoutTarget,
        'without target',
    );
});

it('scrubs APP_ENV for children when no target was set', function (): void {
    $environment = App\Services\Upgrade\UpgradeCacheWorkflow::workerEnvironment(null);
    assertSame(false, $environment['APP_ENV'], 'APP_ENV removed');
    assertTrue(App\Services\Upgrade\UpgradeCacheWorkflow::isCacheWorker($environment), 'worker marker');

    $clearEnv = App\Services\Upgrade\UpgradeCacheWorkflow::clearChildEnvironment(null);
    assertSame(false, $clearEnv['APP_ENV'], 'config:clear also scrubs');
});

it('config:clear command never implies a rebuild', function (): void {
    assertSame(
        ['/usr/bin/php', 'artisan', 'config:clear', '--no-interaction'],
        App\Services\Upgrade\UpgradeCacheWorkflow::configClearCommand('/usr/bin/php', null),
        'clear without env',
    );
    assertTrue(
        ! method_exists(App\Services\Upgrade\UpgradeCacheWorkflow::class, 'recacheCommands'),
        'no recacheCommands helper',
    );
});

it('preserves non-zero child exit statuses', function (): void {
    assertSame(0, App\Services\Upgrade\UpgradeCacheWorkflow::preserveExitCode(0), 'success');
    assertSame(42, App\Services\Upgrade\UpgradeCacheWorkflow::preserveExitCode(42), 'child failure');
});

it('clear-config-cache.php removes a pre-bootstrap cache file', function () use ($firstRelease, $upgradeRoot): void {
    $cachePath = $firstRelease.'/bootstrap/cache/config.php';
    file_put_contents($cachePath, '<?php return [];');
    $command = escapeshellarg(PHP_BINARY).' '.escapeshellarg($upgradeRoot.'/clear-config-cache.php').' '.escapeshellarg($cachePath);
    exec($command, $output, $exitCode);
    assertSame(0, $exitCode, 'script exit');
    assertTrue(! is_file($cachePath), 'cache gone');
});

it('accepts clear-then-steps-then-queue:restart wiring without cache rebuild', function (): void {
    $handleBody = <<<'PHP'
        if (($exitCode = $this->beginUpgradeWithFreshConfiguration()) !== null) {
            return $exitCode;
        }
        $this->call('migrate');
        $this->call('optimize:clear');
        $this->call('queue:restart');
        return self::SUCCESS;
    PHP;

    assertSame([], App\Services\Upgrade\UpgradeCacheWorkflow::validateHandleWiring($handleBody), 'valid wiring');
});

it('rejects migrate before the guard and any config:cache rebuild', function (): void {
    $broken = <<<'PHP'
        $this->call('migrate');
        $this->beginUpgradeWithFreshConfiguration();
        $this->call('config:cache');
        $this->call('queue:restart');
    PHP;

    $errors = App\Services\Upgrade\UpgradeCacheWorkflow::validateHandleWiring($broken);
    assertTrue(
        (bool) array_filter($errors, fn (string $error) => str_contains($error, 'migrate before begin')),
        'migrate-before-guard',
    );
    assertTrue(
        (bool) array_filter($errors, fn (string $error) => str_contains($error, 'config:cache')),
        'no config:cache',
    );
});

removeTree($firstRelease);

if ($failed > 0) {
    fwrite(STDERR, "behaviour: {$failed} failed\n");
    exit(1);
}

fwrite(STDOUT, "behaviour: ok\n");
exit(0);
