import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { scaffoldProduct } from './new-product.mjs';
import { syncStandards } from './sync-standards.mjs';

/**
 * A throwaway starter-kit app: `artisan` and the kit's `components.json`.
 */
function makeStarterKitApp() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'qiick-new-product-'));

    fs.writeFileSync(path.join(root, 'artisan'), '');
    fs.writeFileSync(
        path.join(root, 'components.json'),
        JSON.stringify({
            style: 'new-york',
            aliases: { ui: '@/components/ui' },
        }),
    );

    return root;
}

const readJson = (root, file) =>
    JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

test('the CLI accepts every brand preset published by the registry', (testContext) => {
    const root = makeStarterKitApp();
    testContext.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const script = fileURLToPath(new URL('./new-product.mjs', import.meta.url));
    const registry = JSON.parse(
        fs.readFileSync(
            new URL('../registry/registry.json', import.meta.url),
            'utf8',
        ),
    );
    const presetItems = registry.items.filter(({ name }) =>
        name.startsWith('theme-'),
    );

    assert.ok(presetItems.some(({ name }) => name === 'theme-beech'));

    for (const { name } of presetItems) {
        const brand = name.slice('theme-'.length);
        const preset = brand[0].toUpperCase() + brand.slice(1);
        const output = execFileSync(
            process.execPath,
            [
                script,
                '--target',
                root,
                '--name',
                'example',
                '--preset',
                preset,
                '--ref',
                'v1.2.3',
            ],
            { encoding: 'utf8' },
        );

        assert.match(output, new RegExp(`@qiick/${name}\\b`));
        fs.rmSync(path.join(root, 'qiick-standards.json'));
    }
});

test('scaffolds a starter-kit app into a synced qiick product pinned to one ref', (testContext) => {
    const root = makeStarterKitApp();
    testContext.after(() => fs.rmSync(root, { force: true, recursive: true }));

    scaffoldProduct({
        targetRoot: root,
        appName: 'acme',
        preset: 'Blue',
        ref: 'v1.2.3',
    });

    assert.equal(readJson(root, 'qiick-standards.json').ref, 'v1.2.3');
    assert.equal(readJson(root, 'qiick-standards.json').app, true);
    assert.deepEqual(readJson(root, 'standards/third-party-origins.json'), {
        origins: {},
    });
    assert.equal(
        readJson(root, 'components.json').registries['@qiick'],
        'https://raw.githubusercontent.com/qiick-io/app-ui/v1.2.3/public/r/{name}.json',
    );
    assert.equal(readJson(root, 'components.json').style, 'new-york');

    const workflow = fs.readFileSync(
        path.join(root, '.github/workflows/qiick.yml'),
        'utf8',
    );

    assert.match(workflow, /drift-check\.yml@v1\.2\.3/);
    assert.match(workflow, /php-quality\.yml@v1\.2\.3/);
    assert.match(workflow, /package: qiick\/acme/);
    assert.doesNotMatch(workflow, /@develop/);
    for (const file of [
        'docs/upgrade.md',
        'app/Services/PersonalDataDatabaseErrorService.php',
        'resources/js/lib/private-inertia-history.ts',
        'resources/js/lib/non-inertia-error.ts',
    ]) {
        assert.ok(fs.existsSync(path.join(root, file)), file);
    }
    assert.match(
        fs.readFileSync(path.join(root, '.gitignore'), 'utf8'),
        /graphify-out/,
    );
    for (const file of [
        'GOVERNANCE.md',
        'CONTRIBUTING.md',
        'CODE_OF_CONDUCT.md',
    ]) {
        fs.copyFileSync(
            new URL(`../standards/templates/${file}`, import.meta.url),
            path.join(root, file),
        );
    }
    assert.deepEqual(syncStandards(root, { isCheck: true }), []);
});

test('offers all registry brand presets and prints the selected Signaculum install', (testContext) => {
    const root = makeStarterKitApp();
    testContext.after(() => fs.rmSync(root, { force: true, recursive: true }));
    const script = fileURLToPath(new URL('./new-product.mjs', import.meta.url));
    const help = execFileSync(process.execPath, [script, '--help'], {
        encoding: 'utf8',
    });

    assert.match(help, /Presets: Teal, Blue, Signaculum/);

    const output = execFileSync(
        process.execPath,
        [
            script,
            '--target',
            root,
            '--name',
            'acme',
            '--preset',
            'Signaculum',
            '--ref',
            'v1.2.3',
        ],
        { encoding: 'utf8' },
    );

    assert.equal(readJson(root, 'qiick-standards.json').uiPreset, 'Signaculum');
    assert.match(
        output,
        /shadcn@latest add @qiick\/theme @qiick\/theme-signaculum /,
    );
    assert.match(output, / @qiick\/format /);
});

test('keeps an existing qiick-standards.json and refuses a non-Laravel target', () => {
    const root = makeStarterKitApp();
    const allowlist = {
        origins: {
            'https://tiles.example': 'The coordinate picker loads these tiles.',
        },
    };

    fs.writeFileSync(
        path.join(root, 'qiick-standards.json'),
        JSON.stringify({ ref: 'v0.9.0', uiPreset: 'Teal', app: true }),
    );
    fs.mkdirSync(path.join(root, 'standards'));
    fs.writeFileSync(
        path.join(root, 'standards/third-party-origins.json'),
        JSON.stringify(allowlist),
    );
    scaffoldProduct({
        targetRoot: root,
        appName: 'acme',
        preset: 'Teal',
        ref: 'v1.0.0',
    });

    assert.equal(readJson(root, 'qiick-standards.json').ref, 'v0.9.0');
    assert.deepEqual(
        readJson(root, 'standards/third-party-origins.json'),
        allowlist,
    );
    assert.match(
        readJson(root, 'components.json').registries['@qiick'],
        /\/v0\.9\.0\//,
    );

    fs.rmSync(path.join(root, 'artisan'));
    assert.throws(
        () =>
            scaffoldProduct({
                targetRoot: root,
                appName: 'acme',
                preset: 'Teal',
                ref: 'v1.0.0',
            }),
        /not a Laravel app/,
    );
    assert.throws(
        () =>
            scaffoldProduct({
                targetRoot: root,
                appName: 'Acme App',
                preset: 'Teal',
                ref: 'v1.0.0',
            }),
        /kebab-case/,
    );
});

test('prints the documented core installs for a fresh product', (testContext) => {
    const root = makeStarterKitApp();
    testContext.after(() => fs.rmSync(root, { force: true, recursive: true }));
    const script = fileURLToPath(new URL('./new-product.mjs', import.meta.url));
    const output = execFileSync(
        process.execPath,
        [script, '--target', root, '--name', 'acme', '--ref', 'v1.2.3'],
        { encoding: 'utf8' },
    );
    const guide = fs.readFileSync(
        new URL('../docs/new-product.md', import.meta.url),
        'utf8',
    );
    const installLines = (content) =>
        content
            .split('\n')
            .filter((line) =>
                line.trimStart().startsWith('npx shadcn@latest add '),
            );
    const itemNames = (content) =>
        installLines(content)
            .flatMap((line) =>
                [
                    ...line.split('#', 1)[0].matchAll(/@qiick\/([a-z0-9-]+)/g),
                ].map((match) => match[1]),
            )
            .sort();
    const printedItems = itemNames(output);

    assert.deepEqual(printedItems, itemNames(guide));

    const registry = JSON.parse(
        fs.readFileSync(
            new URL('../registry/registry.json', import.meta.url),
            'utf8',
        ),
    );
    const publishedItems = new Set(registry.items.map(({ name }) => name));

    for (const printedItem of printedItems) {
        assert.ok(
            publishedItems.has(printedItem),
            `Unpublished item ${printedItem}`,
        );
    }

    for (const requiredItem of [
        'command-palette',
        'keyboard-shortcuts',
        'filter-bar',
        'unsaved-changes-guard',
        'setup-closed',
        'roles-page',
        'route-progress',
        'error-page',
    ]) {
        assert.ok(
            printedItems.includes(requiredItem),
            `Missing ${requiredItem}`,
        );
    }

    assert.match(
        output,
        /roles-page --overwrite +# omit when recording a roles-page divergence/,
    );
});

test('split and integrated app names keep their Composer suffix and strip it from Artisan', (testContext) => {
    const root = makeStarterKitApp();
    testContext.after(() => fs.rmSync(root, { recursive: true, force: true }));

    for (const suffix of ['app', 'core']) {
        const target = path.join(root, 'example-' + suffix);
        fs.mkdirSync(target);
        fs.writeFileSync(path.join(target, 'artisan'), '');
        fs.writeFileSync(
            path.join(target, 'composer.json'),
            '{"name":"laravel/react-starter-kit"}',
        );

        scaffoldProduct({
            targetRoot: target,
            appName: 'example',
            preset: 'Blue',
            ref: 'v1.2.3',
            productType: 'media',
        });

        assert.equal(
            readJson(target, 'composer.json').name,
            'qiick/example-' + suffix,
        );
        assert.ok(
            readJson(target, 'qiick-standards.json').requiredItems.includes(
                'files-grid',
            ),
        );
        assert.ok(
            readJson(target, 'qiick-standards.json').requiredItems.includes(
                'theme-blue',
            ),
        );
        assert.match(
            fs.readFileSync(
                path.join(target, '.github/workflows/qiick.yml'),
                'utf8',
            ),
            /command: example\n/,
        );
        assert.match(
            fs.readFileSync(
                path.join(target, 'app/Console/Commands/InstallCommand.php'),
                'utf8',
            ),
            /'example:install/,
        );
    }
});

test('explicit names are applied and existing app templates are preserved', (testContext) => {
    const root = makeStarterKitApp();
    testContext.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const dockerfile = path.join(root, 'Dockerfile');
    fs.writeFileSync(dockerfile, '# Existing production image\n');

    const options = {
        targetRoot: root,
        appName: 'example-app',
        packageName: 'acme/example-web',
        command: 'studio',
        preset: 'Teal',
        ref: 'v1.2.3',
    };
    scaffoldProduct(options);
    const workflow = fs.readFileSync(
        path.join(root, '.github/workflows/qiick.yml'),
        'utf8',
    );

    assert.match(workflow, /package: acme\/example-web\n +command: studio\n/);
    const { requiredItems } = readJson(root, 'qiick-standards.json');
    assert.ok(requiredItems.includes('settings-navigation'));
    assert.ok(!requiredItems.includes('files-grid'));
    assert.equal(
        fs.readFileSync(dockerfile, 'utf8'),
        '# Existing production image\n',
    );
    assert.match(
        fs.readFileSync(path.join(root, 'docker-compose.yml'), 'utf8'),
        /ghcr.io\/qiick-io\/example-web:/,
    );
    assert.match(
        fs.readFileSync(path.join(root, 'docker/entrypoint.sh'), 'utf8'),
        /studio:sync-permissions/,
    );
    assert.deepEqual(scaffoldProduct(options), []);
});

test('standalone libraries get the package standards and no app UI or distribution files', (testContext) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'qiick-new-package-'));
    testContext.after(() => fs.rmSync(root, { recursive: true, force: true }));
    fs.writeFileSync(
        path.join(root, 'composer.json'),
        '{"name":"qiick/example-core"}',
    );

    scaffoldProduct({
        targetRoot: root,
        appName: 'example-core',
        preset: 'Teal',
        ref: 'v1.2.3',
        productType: 'package',
    });

    const standards = readJson(root, 'qiick-standards.json');
    assert.equal(standards.package, true);
    assert.deepEqual(standards.requiredItems, []);
    assert.equal(
        fs.existsSync(path.join(root, '.github/workflows/qiick.yml')),
        false,
    );
    assert.equal(fs.existsSync(path.join(root, 'Dockerfile')), false);
});
