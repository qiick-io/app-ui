#!/usr/bin/env node
/**
 * Turns a fresh Laravel React starter-kit app into a qiick product in one step
 * (Node 26, no dependencies). Run it from an app-ui checkout at the release the
 * app will pin:
 *
 *     node scripts/new-product.mjs --target ../<app> --name <app> [--preset <name>] [--ref vX.Y.Z]
 *
 * See docs/new-product.md for names, product types and integration steps.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { ignoresGraphifyOut, syncStandards } from './sync-standards.mjs';

const appUiRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const registry = JSON.parse(
    fs.readFileSync(path.join(appUiRoot, 'registry/registry.json'), 'utf8'),
);
// Teal comes from the base. Every theme-<name> item is an installable preset.
const presetItems = {
    Teal: 'theme',
    ...Object.fromEntries(
        registry.items
            .filter(({ name }) => name.startsWith('theme-'))
            .map(({ name }) => [
                name
                    .slice('theme-'.length)
                    .split('-')
                    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                    .join('-'),
                name,
            ]),
    ),
};
const presetChoices = Object.keys(presetItems).join(', ');

/**
 * The latest `vX.Y.Z` tag of this app-ui checkout, or `develop` before the first release.
 */
function latestReleaseTag() {
    try {
        const tags = execFileSync(
            'git',
            ['tag', '--list', 'v*', '--sort=-v:refname'],
            {
                cwd: appUiRoot,
                encoding: 'utf8',
                stdio: ['ignore', 'pipe', 'ignore'],
            },
        )
            .split('\n')
            .filter((tag) => /^v\d+\.\d+\.\d+$/.test(tag));

        return tags[0] ?? 'develop';
    } catch {
        return 'develop';
    }
}

const productTemplates = path.join(appUiRoot, 'standards/templates/product');
const appItems = [
    'shadcn-utilities',
    'app-shell',
    'nav-user',
    'page-layout',
    'page-header',
    'page-empty-state',
    'empty',
    'settings-navigation',
    'settings-form-actions',
    'setup-closed',
    'roles-page',
    'error-page',
    'route-progress',
    'toast',
    'format',
    'sonner',
    'command-palette',
    'keyboard-shortcuts',
    'data-table',
    'filter-bar',
    'date-picker',
    'date-range-picker',
    'unsaved-changes-guard',
];
const productItems = {
    app: appItems,
    media: [...appItems, 'files-grid'],
    package: [],
};

/**
 * @param {string} ref
 * @param {string} packageName
 * @param {string} command
 */
function renderQiickWorkflow(ref, packageName, command) {
    return `# qiick checks, from qiick-io/app-ui at the pinned release (docs/new-product.md).
# Bump the ref together with "ref" in qiick-standards.json and the @qiick URL in components.json.
name: qiick

on:
  push:
    branches: [develop, main]
  pull_request:
    branches: [develop, main]
    types: [opened, edited, synchronize, reopened]

permissions:
  contents: read

jobs:
  pr-title:
    if: github.event_name == 'pull_request'
    uses: qiick-io/app-ui/.github/workflows/pr-title.yml@${ref}

  app-ui-drift:
    uses: qiick-io/app-ui/.github/workflows/drift-check.yml@${ref}
    with:
      standards: true

  php-quality:
    uses: qiick-io/app-ui/.github/workflows/php-quality.yml@${ref}

  ui-quality:
    uses: qiick-io/app-ui/.github/workflows/ui-quality.yml@${ref}

  migrations-frozen:
    uses: qiick-io/app-ui/.github/workflows/migrations-frozen.yml@${ref}

  distribution-smoke:
    uses: qiick-io/app-ui/.github/workflows/app-distribution-smoke.yml@${ref}
    with:
      package: ${packageName}
      command: ${command}
`;
}

/**
 * @param {string} file
 * @param {string} content
 * @param {string[]} written
 */
function writeIfMissing(file, content, written) {
    if (fs.existsSync(file)) {
        return;
    }

    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content, { flag: 'wx' });
    written.push(file);
}

/**
 * Ensures `.gitignore` ignores the local graphify output (standards check).
 * @param {string} targetRoot
 * @param {string[]} written
 */
function ensureGraphifyOutIgnored(targetRoot, written) {
    const gitignorePath = path.join(targetRoot, '.gitignore');

    if (!fs.existsSync(gitignorePath)) {
        fs.writeFileSync(gitignorePath, '/graphify-out/\n');
        written.push(gitignorePath);

        return;
    }

    const existing = fs.readFileSync(gitignorePath, 'utf8');

    if (ignoresGraphifyOut(existing)) {
        return;
    }

    const prefix =
        existing === '' || existing.endsWith('\n') ? existing : `${existing}\n`;

    fs.writeFileSync(gitignorePath, `${prefix}/graphify-out/\n`);
    written.push(gitignorePath);
}

/** Copy additive starter files and substitute the two names used across PHP and distribution. */
function copyProductTemplates(targetRoot, repository, command, written) {
    for (const template of fs.readdirSync(productTemplates, {
        recursive: true,
        withFileTypes: true,
    })) {
        if (!template.isFile() || template.name === 'README.md') {
            continue;
        }

        const source = path.join(template.parentPath, template.name);
        const target = path.join(
            targetRoot,
            path.relative(productTemplates, source),
        );
        const content = fs
            .readFileSync(source, 'utf8')
            .replaceAll('__PRODUCT_REPOSITORY__', repository)
            .replaceAll('__PRODUCT_COMMAND__', command);

        writeIfMissing(target, content, written);
    }

    // Keep the shared upgrade implementation in one place in app-ui.
    for (const [file, directory] of [
        ['ConfigurationCache.php', 'app/Services/Upgrade'],
        ['UpgradeCacheWorkflow.php', 'app/Services/Upgrade'],
        ['EnsuresFreshConfigurationForUpgradeTrait.php', 'app/Traits'],
        ['clear-config-cache.php', 'scripts'],
    ]) {
        const source = fs.readFileSync(
            path.join(appUiRoot, 'standards/php/upgrade', file),
            'utf8',
        );

        writeIfMissing(path.join(targetRoot, directory, file), source, written);
    }

    for (const locale of ['en', 'it', 'de']) {
        const source = fs.readFileSync(
            path.join(appUiRoot, 'registry/locales', `${locale}.json`),
            'utf8',
        );

        writeIfMissing(
            path.join(
                targetRoot,
                'resources/js/locales/qiick',
                `${locale}.json`,
            ),
            source,
            written,
        );
    }
}

/** Keep the starter manifest aligned with the distribution workflow. Install owns migrations. */
function configureComposer(file, packageName, isApp, written) {
    if (!fs.existsSync(file)) {
        return;
    }

    const composer = JSON.parse(fs.readFileSync(file, 'utf8'));
    const original = JSON.stringify(composer);
    composer.name = packageName;

    if (isApp && Array.isArray(composer.scripts?.['post-create-project-cmd'])) {
        composer.scripts['post-create-project-cmd'] = composer.scripts[
            'post-create-project-cmd'
        ].filter(
            (script) => script !== '@php artisan migrate --graceful --ansi',
        );
    }

    if (JSON.stringify(composer) !== original) {
        fs.writeFileSync(file, `${JSON.stringify(composer, null, 4)}\n`);
        written.push(file);
    }
}

/**
 * @param {{ targetRoot: string, appName: string, preset: string, ref: string, packageName?: string, command?: string, productType?: string }} options
 * @returns {string[]} Files written or changed, relative to the target
 */
export function scaffoldProduct({
    targetRoot,
    appName,
    preset,
    ref: requestedRef,
    packageName,
    command,
    productType = 'app',
}) {
    if (!/^[a-z][a-z0-9-]*$/.test(appName)) {
        throw new Error(`--name must be kebab-case (got "${appName}").`);
    }

    if (!Object.hasOwn(presetItems, preset)) {
        throw new Error(
            `--preset must be one of ${presetChoices}; a new brand preset is added to the registry first.`,
        );
    }

    if (!Object.hasOwn(productItems, productType)) {
        throw new Error('--type must be app, media, or package.');
    }

    const isApp = productType !== 'package';
    const directoryName = path.basename(targetRoot);
    const repository = [`${appName}-app`, `${appName}-core`].includes(
        directoryName,
    )
        ? directoryName
        : appName;

    packageName ??= `qiick/${repository}`;
    command ??= appName.replace(/-(?:app|core)$/, '');

    if (!/^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/.test(packageName)) {
        throw new Error(
            '--package must be a Composer name in vendor/package form.',
        );
    }

    if (!/^[a-z][a-z0-9-]*$/.test(command)) {
        throw new Error('--command must be a kebab-case Artisan namespace.');
    }

    if (isApp && !fs.existsSync(path.join(targetRoot, 'artisan'))) {
        throw new Error(
            `${targetRoot} is not a Laravel app: create it from the React starter kit first (docs/new-product.md, step 1).`,
        );
    }

    if (!isApp && !fs.existsSync(path.join(targetRoot, 'composer.json'))) {
        throw new Error(
            'Create composer.json before scaffolding a Composer package.',
        );
    }

    /** @type {string[]} */
    const written = [];
    const at = (file) => path.join(targetRoot, file);
    // An app that already pins a ref keeps it: every pin must name the same release.
    const existing = fs.existsSync(at('qiick-standards.json'))
        ? JSON.parse(fs.readFileSync(at('qiick-standards.json'), 'utf8'))
        : {};
    const ref = existing.ref ?? requestedRef;

    if (!/^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(ref)) {
        throw new Error('--ref must be a Git tag, branch, or commit SHA.');
    }

    writeIfMissing(
        at('qiick-standards.json'),
        `${JSON.stringify(
            {
                $comment:
                    'qiick standards pack: https://github.com/qiick-io/app-ui/tree/develop/standards',
                ref,
                php: true,
                ...(isApp
                    ? {
                          uiPreset: preset,
                          frontendRoots: ['resources/js'],
                          oxlint: true,
                          app: true,
                          requiredItems: requiredAppItems(preset, productType),
                      }
                    : {
                          package: true,
                          requiredItems: [],
                      }),
            },
            null,
            4,
        )}\n`,
        written,
    );

    const componentsPath = at('components.json');

    if (isApp && fs.existsSync(componentsPath)) {
        const components = JSON.parse(fs.readFileSync(componentsPath, 'utf8'));
        const registryUrl = `https://raw.githubusercontent.com/qiick-io/app-ui/${ref}/public/r/{name}.json`;

        if (components.registries?.['@qiick'] !== registryUrl) {
            components.registries = {
                ...components.registries,
                '@qiick': registryUrl,
            };
            fs.writeFileSync(
                componentsPath,
                `${JSON.stringify(components, null, 4)}\n`,
            );
            written.push(componentsPath);
        }
    }

    if (isApp) {
        writeIfMissing(
            at('standards/third-party-origins.json'),
            '{\n    "origins": {}\n}\n',
            written,
        );
        writeIfMissing(at('.nvmrc'), '26\n', written);
        writeIfMissing(
            at('.github/workflows/qiick.yml'),
            renderQiickWorkflow(ref, packageName, command),
            written,
        );
        copyProductTemplates(
            targetRoot,
            packageName.split('/')[1],
            command,
            written,
        );
    }

    if (!existing.ref) {
        configureComposer(at('composer.json'), packageName, isApp, written);
    }

    ensureGraphifyOutIgnored(targetRoot, written);

    written.push(
        ...syncStandards(targetRoot, { isCheck: false }).map((file) =>
            at(file),
        ),
    );

    return written.map((file) => path.relative(targetRoot, file));
}

/** Bootstrap each app with the base theme and its chosen brand, followed by its UI items. */
function requiredAppItems(preset, productType) {
    return [
        ...new Set([
            'theme',
            presetItems[preset],
            ...productItems[productType],
        ]),
    ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    try {
        const { values } = parseArgs({
            options: {
                help: { type: 'boolean' },
                target: { type: 'string' },
                name: { type: 'string' },
                preset: { type: 'string', default: 'Teal' },
                ref: { type: 'string' },
                package: { type: 'string' },
                command: { type: 'string' },
                type: { type: 'string', default: 'app' },
            },
        });
        if (values.help) {
            console.log(`Usage: node scripts/new-product.mjs --target <path> --name <product> [--package <vendor/package>] [--command <namespace>] [--type app|media|package] [--preset <name>] [--ref <ref>]
Presets: ${presetChoices} (default: Teal)`);
            process.exit(0);
        }

        const targetRoot = path.resolve(values.target ?? process.cwd());
        const appName = values.name ?? path.basename(targetRoot);
        const written = scaffoldProduct({
            targetRoot,
            appName,
            preset: values.preset,
            ref: values.ref ?? latestReleaseTag(),
            packageName: values.package,
            command: values.command,
            productType: values.type,
        });
        const standards = JSON.parse(
            fs.readFileSync(
                path.join(targetRoot, 'qiick-standards.json'),
                'utf8',
            ),
        );

        console.log(
            `new-product: ${appName} pinned to app-ui ${standards.ref}`,
        );
        console.log(written.map((file) => `  wrote ${file}`).join('\n'));

        if (values.type !== 'package') {
            const items =
                standards.requiredItems ??
                requiredAppItems(values.preset, values.type);

            const installedItems = items.filter(
                (item) => item !== 'roles-page',
            );

            console.log(
                `  npx shadcn@latest add ${installedItems.map((item) => `@qiick/${item}`).join(' ')} --overwrite`,
            );

            if (items.includes('roles-page')) {
                console.log(
                    '  npx shadcn@latest add @qiick/roles-page --overwrite   # omit when recording a roles-page divergence',
                );
            }
            console.log(
                '  wire the generated stubs following standards/templates/product/README.md in app-ui',
            );
        }
    } catch (error) {
        console.error(`new-product: ${error.message}`);
        process.exit(1);
    }
}
