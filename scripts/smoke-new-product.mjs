#!/usr/bin/env node
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const appUi = fileURLToPath(new URL('../', import.meta.url));
// Snapshot of the Laravel 13 React kit with Vite+ and Fortify feature selection.
const starterRevision = '5610461b527634fe68793ed6921b3473b38d9d5c';
const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'product-smoke-'));
const app = path.join(temporaryRoot, 'example-app');
const archive = path.join(temporaryRoot, 'starter.tar.gz');
const runAsync = promisify(execFile);
const database = path.join(app, 'database/database.sqlite');
const environment = {
    ...process.env,
    APP_ENV: 'local',
    APP_URL: 'http://localhost',
    DB_CONNECTION: 'sqlite',
    DB_DATABASE: database,
    DB_URL: '',
    CACHE_STORE: 'database',
    QUEUE_CONNECTION: 'database',
    SESSION_DRIVER: 'database',
};
delete environment.APP_KEY;
delete environment.APP_CONFIG_CACHE;

/** Run commands in the throwaway project, reporting tool output on failure. */
function run(executable, args, options = {}) {
    return execFileSync(executable, args, {
        cwd: app,
        stdio: 'inherit',
        env: environment,
        ...options,
    });
}

/** Apply one integration point from the template README to the pinned starter kit. */
function edit(file, anchor, replacement) {
    const target = path.join(app, file);
    const source = fs.readFileSync(target, 'utf8');

    assert.ok(
        typeof anchor === 'string'
            ? source.includes(anchor)
            : anchor.test(source),
        'Starter kit anchor missing in ' + file,
    );
    fs.writeFileSync(target, source.replace(anchor, replacement));
}

/** Prove that forced installs do not bypass the production or runtime guard. */
function verifyInstall() {
    const envFile = path.join(app, '.env');
    const localEnvironment = { ...environment };
    for (const key of [
        'APP_ENV',
        'APP_URL',
        'DB_CONNECTION',
        'DB_URL',
        'DB_HOST',
        'DB_PORT',
        'DB_DATABASE',
        'DB_USERNAME',
        'DB_PASSWORD',
        'DB_SOCKET',
        'LARAVEL_CLOUD',
    ]) {
        delete localEnvironment[key];
    }

    const args = [
        'artisan',
        'example:install',
        '--no-interaction',
        '--force',
        '--no-npm',
    ];
    // Keep the one-time setup links out of CI logs.
    const captured = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] };
    const refused = (error) =>
        error.status === 1 && /requires --write-env/.test(error.stdout);

    assert.throws(
        () => run('php', args, { ...captured, env: localEnvironment }),
        (error) => error.status === 1 && /Configure APP_KEY/.test(error.stdout),
    );
    run('php', ['artisan', 'key:generate', '--force'], {
        env: localEnvironment,
    });
    const configured = fs.readFileSync(envFile, 'utf8');
    const production = configured.replace(
        /^APP_ENV=.*$/m,
        'APP_ENV=production',
    );
    assert.notEqual(production, configured);
    fs.writeFileSync(envFile, production);
    assert.throws(
        () => run('php', args, { ...captured, env: localEnvironment }),
        refused,
    );
    assert.equal(fs.readFileSync(envFile, 'utf8'), production);

    fs.writeFileSync(envFile, configured);
    const managed = {
        ...environment,
        APP_ENV: 'staging',
        APP_KEY: configured.match(/^APP_KEY=(.+)$/m)[1],
    };
    assert.throws(
        () => run('php', args, { ...captured, env: managed }),
        refused,
    );
    assert.equal(fs.readFileSync(envFile, 'utf8'), configured);
    fs.rmSync(envFile);
    assert.throws(
        () => run('php', args, { ...captured, env: managed }),
        refused,
    );
    assert.equal(fs.existsSync(envFile), false);
    assert.equal(fs.statSync(database).size, 0);

    const authorized = run('php', [...args, '--write-env'], {
        ...captured,
        env: managed,
    });
    assert.match(authorized, /\/setup#token=[A-Za-z0-9]{48}/);
    assert.equal(fs.existsSync(envFile), false);
    fs.writeFileSync(envFile, configured);

    const local = run('php', args, { ...captured, env: localEnvironment });
    assert.match(local, /\/setup#token=[A-Za-z0-9]{48}/);
    assert.equal(fs.readFileSync(envFile, 'utf8'), configured);
}

/** Install registry items built from this checkout, using the normal shadcn CLI. */
async function installRegistry() {
    const server = createServer((request, response) => {
        const name = request.url?.match(/^\/([a-z0-9-]+\.json)$/)?.[1];
        const item = name && path.join(appUi, 'public/r', name);

        if (!item || !fs.existsSync(item)) {
            response.writeHead(404).end();

            return;
        }

        response.setHeader('content-type', 'application/json');
        fs.createReadStream(item).pipe(response);
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

    try {
        const componentsFile = path.join(app, 'components.json');
        const components = JSON.parse(fs.readFileSync(componentsFile, 'utf8'));
        const pinnedRegistry = components.registries['@qiick'];

        assert.match(pinnedRegistry, /\/develop\/public\/r\/\{name\}\.json$/);
        components.registries['@qiick'] =
            'http://127.0.0.1:' + server.address().port + '/{name}.json';
        fs.writeFileSync(componentsFile, JSON.stringify(components));

        const standards = JSON.parse(
            fs.readFileSync(path.join(app, 'qiick-standards.json'), 'utf8'),
        );
        const shadcn = path.join(appUi, 'node_modules/shadcn/dist/index.js');
        const { stdout } = await runAsync(
            process.execPath,
            [
                shadcn,
                'add',
                '--yes',
                '--overwrite',
                ...standards.requiredItems.map((item) => '@qiick/' + item),
            ],
            { cwd: app, maxBuffer: 8 * 1024 * 1024 },
        );
        process.stdout.write(stdout);

        const installedComponents = JSON.parse(
            fs.readFileSync(componentsFile, 'utf8'),
        );
        installedComponents.registries['@qiick'] = pinnedRegistry;
        fs.writeFileSync(
            componentsFile,
            JSON.stringify(installedComponents, null, 4) + '\n',
        );
    } finally {
        server.close();
    }
}

try {
    fs.mkdirSync(app);
    run('curl', [
        '-fsSL',
        '--retry',
        '3',
        'https://codeload.github.com/laravel/react-starter-kit/tar.gz/' +
            starterRevision,
        '-o',
        archive,
    ]);
    run('tar', ['-xzf', archive, '--strip-components=1']);
    fs.rmSync(path.join(app, 'pnpm-workspace.yaml'), { force: true });

    fs.copyFileSync(path.join(app, '.env.example'), path.join(app, '.env'));
    // Only the disposable SQLite file under this temp root can be migrated.
    fs.writeFileSync(database, '');
    fs.appendFileSync(
        path.join(app, '.env'),
        '\nDB_DATABASE=' + JSON.stringify(database) + '\n',
    );
    assert.ok(
        fs
            .readFileSync(path.join(app, '.env'), 'utf8')
            .includes('DB_CONNECTION=sqlite'),
    );
    run('composer', [
        'require',
        'spatie/laravel-permission:^8.5',
        'qiick/excubia-core:^1.0@RC',
        '--no-interaction',
        '--no-scripts',
        '--no-progress',
    ]);
    run('php', ['artisan', 'package:discover', '--no-interaction']);
    run(
        'php',
        [
            'artisan',
            'install:features',
            '--no-interaction',
            '--answers=' +
                JSON.stringify({
                    auth_features: [
                        'email-verification',
                        '2fa',
                        'passkeys',
                        'password-confirmation',
                    ],
                }),
        ],
        { env: { ...environment, LARAVEL_INSTALLER_NO_NODE: 'true' } },
    );

    run(process.execPath, [
        path.join(appUi, 'scripts/new-product.mjs'),
        '--target',
        app,
        '--name',
        'example',
        '--type',
        'media',
        '--package',
        'qiick/example-app',
        '--command',
        'example',
        '--preset',
        'Blue',
        '--ref',
        'develop',
    ]);
    run('composer', [
        'update',
        '--lock',
        '--no-interaction',
        '--no-scripts',
        '--no-progress',
    ]);
    run('php', [
        'artisan',
        'vendor:publish',
        '--provider=Spatie\\Permission\\PermissionServiceProvider',
        '--no-interaction',
    ]);

    edit(
        'app/Models/User.php',
        '    use HasFactory,',
        '    use \\Spatie\\Permission\\Traits\\HasRoles;\n\n    use HasFactory,',
    );
    edit(
        'bootstrap/app.php',
        "        health: '/up',",
        "        health: '/up',\n        then: require __DIR__.'/product.php',",
    );
    edit(
        'bootstrap/app.php',
        'return Application::configure(',
        '$application = Application::configure(',
    );
    edit(
        'bootstrap/app.php',
        '    ->withMiddleware(function (Middleware $middleware): void {',
        '    ->withMiddleware(function (Middleware $middleware): void {\n' +
            "        $middleware->preventRequestsDuringMaintenance(except: ['health/live']);\n" +
            '        $middleware->trustProxies(headers: Request::HEADER_X_FORWARDED_FOR\n' +
            '            | Request::HEADER_X_FORWARDED_PROTO\n' +
            '            | Request::HEADER_X_FORWARDED_PORT);\n',
    );
    fs.appendFileSync(
        path.join(app, 'bootstrap/app.php'),
        '\n\\App\\Console\\Commands\\InstallCommand::captureRuntimeConfiguration($application);\n\nreturn $application;\n',
    );
    edit(
        'bootstrap/app.php',
        '        $exceptions->shouldRenderJsonWhen(',
        "        $exceptions->dontFlash(['setup_token']);\n" +
            '        $exceptions->report((new \\App\\Services\\PersonalDataDatabaseErrorService)->report(...));\n' +
            '        $exceptions->respond(new \\App\\Http\\Responses\\RenderProductErrorResponse);\n\n' +
            '        $exceptions->shouldRenderJsonWhen(',
    );
    fs.appendFileSync(
        path.join(app, 'routes/console.php'),
        "\n\\Illuminate\\Support\\Facades\\Schedule::command('excubia:check')->daily()->onOneServer();\n",
    );

    fs.renameSync(
        path.join(app, 'resources/js/layouts/settings/product-layout.tsx'),
        path.join(app, 'resources/js/layouts/settings/layout.tsx'),
    );
    edit(
        'resources/js/components/app-sidebar.tsx',
        "import { NavUser } from '@/components/nav-user';",
        "import { ProductNavUser as NavUser } from '@/components/product-nav-user';",
    );
    edit(
        'resources/js/components/app-header.tsx',
        "import { UserMenuContent } from '@/components/user-menu-content';",
        "import { ProductUserMenuContent } from '@/components/product-nav-user';",
    );
    edit(
        'resources/js/components/app-header.tsx',
        '<UserMenuContent user={auth.user} />',
        '<ProductUserMenuContent />',
    );
    edit(
        'resources/js/app.tsx',
        'import { createInertiaApp }',
        "import './i18n';\n" +
            "import i18next from 'i18next';\n" +
            "import { installNonInertiaErrorToast } from '@/lib/non-inertia-error';\n" +
            "import { installPrivateInertiaHistoryGuard } from '@/lib/private-inertia-history';\n" +
            "import { toast } from '@/lib/toast';\n" +
            "import { routeProgress } from '@/lib/route-progress';\n" +
            'import { createInertiaApp, router }',
    );
    edit(
        'resources/js/app.tsx',
        'createInertiaApp({',
        'installPrivateInertiaHistoryGuard(() => router.clearHistory());\n\n' +
            'if (!import.meta.env.DEV) {\n' +
            '    installNonInertiaErrorToast(router, () =>\n' +
            "        toast.error(i18next.t('errors.unexpectedResponse'), {\n" +
            "            action: { label: i18next.t('errors.tryAgain'), onClick: () => window.location.reload() },\n" +
            '        }),\n' +
            '    );\n' +
            '}\n\n' +
            '// The Inertia `toast` flash, such as the expired-session warning on the sign-in page.\n' +
            "router.on('flash', (event) => {\n" +
            "    const flashToast = event.detail.flash.toast as { type: 'success' | 'info' | 'warning' | 'error'; message: string } | undefined;\n" +
            '    if (flashToast) {\n' +
            '        toast[flashToast.type](flashToast.message);\n' +
            '    }\n' +
            '});\n\ncreateInertiaApp({',
    );
    edit(
        'resources/js/app.tsx',
        /    progress: \{[^}]+\},/,
        '    progress: routeProgress,',
    );
    edit(
        'resources/js/app.tsx',
        "            case name === 'welcome':",
        "            case name === 'auth/setup':\n            case name === 'errors/error-page':\n            case name === 'welcome':",
    );
    fs.copyFileSync(
        path.join(app, 'resources/css/product.css'),
        path.join(app, 'resources/css/app.css'),
    );
    edit(
        'vite.config.ts',
        "import { bunny } from 'laravel-vite-plugin/fonts';\n",
        '',
    );
    edit('vite.config.ts', / {12}fonts: \[\n[\s\S]*? {12}\],\n/, '');
    edit('resources/views/app.blade.php', '        @fonts\n\n', '');
    fs.appendFileSync(
        path.join(app, 'resources/css/app.css'),
        "@import './qiick-theme-blue.css';\n",
    );

    run('npm', [
        'install',
        '--no-audit',
        'i18next@^27',
        'react-i18next@^18',
        '@fontsource-variable/geist',
        '@fontsource-variable/geist-mono',
    ]);
    await installRegistry();

    verifyInstall();
    const proxyIps = run(
        'php',
        [
            '-r',
            'require "vendor/autoload.php"; echo json_encode((require "config/trustedproxy.php")["proxies"]);',
        ],
        {
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'inherit'],
            env: {
                ...environment,
                TRUSTED_PROXIES:
                    '192.0.2.10, 2001:db8::10, *, **, 0.0.0.0/0, ::/0, REMOTE_ADDR',
            },
        },
    );
    assert.deepEqual(JSON.parse(proxyIps), ['192.0.2.10', '2001:db8::10']);
    run('npm', ['run', 'build']);
    run('npm', ['run', 'types:check']);
    assert.ok(fs.existsSync(path.join(app, 'public/build/manifest.json')));
    run('php', ['artisan', 'test', '--filter=ProductScaffoldTest'], {
        env: { ...environment, APP_ENV: 'testing', DB_DATABASE: ':memory:' },
    });
    run('php', ['artisan', 'config:cache']);
    run('php', ['artisan', 'example:upgrade', '--no-interaction', '--force']);
    const schedule = run('php', ['artisan', 'schedule:list'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'inherit'],
    });
    assert.match(schedule, /excubia:check/);

    if (process.argv.includes('--docker')) {
        run('docker', ['compose', 'config', '--quiet'], {
            env: { ...environment, APP_KEY: 'config-validation-placeholder' },
        });
        run('docker', ['build', '--tag', 'qiick-product-smoke:local', '.']);
        run('docker', [
            'buildx',
            'bake',
            '--print',
            '--file',
            'docker-bake.hcl',
        ]);
    }

    console.log(
        'Product smoke passed: scaffold, permissions, first-owner setup, health, build and upgrade.',
    );
} finally {
    fs.rmSync(temporaryRoot, { recursive: true, force: true });
}
