#!/usr/bin/env node
/**
 * Drift check between an app and the qiick registry (#5).
 *
 * Run from the app root (Node 20+, no dependencies):
 *
 *     node check-drift.mjs [--cwd <app root>]
 *
 * - Reads the `@qiick` registry URL from the app's `components.json`; the
 *   release tag in it (`…/app-ui/vX.Y.Z/public/r/{name}.json`, #4) is the
 *   registry version compared against. A local path template also works.
 * - An item counts as installed when any of its files exists in the app. Every
 *   file of an installed item must match the registry byte for byte (line
 *   endings aside), unless `app-ui.overrides.json` lists it with a reason:
 *
 *       { "resources/js/components/ui/button.tsx": "Why it differs" }
 *
 * - A file of an installed item the app leaves out on purpose is listed the
 *   same way; its reason says why it is missing.
 * - Fails on any unexplained difference (printing a diff), on a missing file of
 *   an installed item without an override, and on an override that is not
 *   needed (file matches) or not a registry file.
 *
 * That half proves the fidelity of what an app took, and is blind to what it
 * never took: an app that builds its own screen instead of installing the item
 * stays green. So `qiick-standards.json` also names the items the product must
 * install, and the ones it leaves out on purpose with a reason, the overrides
 * idea one level up (an item instead of a file):
 *
 *       { "requiredItems": ["page-layout"], "divergences": { "page-layout": "Why" } }
 *
 * - Fails on a required item that is not installed and has no divergence, and
 *   on a divergence whose item is installed (it no longer diverges; a file that
 *   differs belongs in `app-ui.overrides.json`), not required, or has no reason.
 */
import fs from 'node:fs';
import path from 'node:path';
import { checkSettingsUi } from './check-settings-ui.mjs';

const OVERRIDES_FILE = 'app-ui.overrides.json';
const STANDARDS_FILE = 'qiick-standards.json';
/** Auth drift exceptions that live under top-level divergences with dated decisions. */
const AUTH_DIVERGENCES = new Set(['fortify-registration']);
const cwdFlag = process.argv.indexOf('--cwd');
const appRoot = path.resolve(
    cwdFlag === -1 ? process.cwd() : process.argv[cwdFlag + 1],
);

/**
 * Settings-style divergence shape for auth escapes: reason, decision, review_by.
 * @param {string} name
 * @param {unknown} divergence
 * @returns {string | null}
 */
function authDivergenceError(name, divergence) {
    if (
        !['reason', 'decision', 'review_by'].every(
            (key) =>
                typeof divergence?.[key] === 'string' &&
                divergence[key].trim() !== '',
        )
    ) {
        return `Divergence "${name}" needs reason, decision, and a valid review_by date (YYYY-MM-DD).`;
    }

    const reviewDate = new Date(divergence.review_by);

    if (
        !Number.isFinite(reviewDate.getTime()) ||
        reviewDate.toISOString().slice(0, 10) !== divergence.review_by
    ) {
        return `Divergence "${name}" needs a valid review_by date (YYYY-MM-DD).`;
    }

    if (divergence.review_by < new Date().toISOString().slice(0, 10)) {
        return `Divergence "${name}" expired on ${divergence.review_by}. Re-review or remove it.`;
    }

    return null;
}

/**
 * @param {string} file - Path relative to the app root
 */
function readAppJson(file) {
    return JSON.parse(fs.readFileSync(path.join(appRoot, file), 'utf8'));
}

/**
 * @param {string} template - Registry URL or path with `{name}`
 * @param {string} name - Item name
 */
async function fetchRegistryJson(template, name) {
    const location = template.replace('{name}', name);

    if (!/^https?:\/\//.test(location)) {
        return JSON.parse(
            fs.readFileSync(path.resolve(appRoot, location), 'utf8'),
        );
    }

    const response = await fetch(location);

    if (!response.ok) {
        throw new Error(`${location}: HTTP ${response.status}`);
    }

    return response.json();
}

/**
 * Where `shadcn add` writes a registry file: its `target`, or its path under
 * `src/` placed in the directory the app's `@/*` alias points to.
 * @param {{ path: string, target?: string }} file
 * @param {string} aliasRoot
 */
function appPathOf(file, aliasRoot) {
    return (
        file.target ??
        path.posix.join(aliasRoot, file.path.replace(/^src\//, ''))
    );
}

/**
 * Minimal unified-style line diff (LCS), enough to show what changed.
 * @param {string} expected
 * @param {string} actual
 */
function lineDiff(expected, actual) {
    const a = expected.split('\n');
    const b = actual.split('\n');
    const lengths = Array.from(
        { length: a.length + 1 },
        () => new Uint32Array(b.length + 1),
    );

    for (let i = a.length - 1; i >= 0; i--) {
        for (let j = b.length - 1; j >= 0; j--) {
            lengths[i][j] =
                a[i] === b[j]
                    ? lengths[i + 1][j + 1] + 1
                    : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
        }
    }

    /** @type {string[]} */
    const lines = [];
    let i = 0;
    let j = 0;

    while (i < a.length || j < b.length) {
        if (i < a.length && j < b.length && a[i] === b[j]) {
            i++;
            j++;
        } else if (
            j < b.length &&
            (i === a.length || lengths[i][j + 1] > lengths[i + 1][j])
        ) {
            lines.push(`  + ${j + 1}: ${b[j]}`);
            j++;
        } else {
            lines.push(`  - ${i + 1}: ${a[i]}`);
            i++;
        }
    }

    return lines.join('\n');
}

const normalize = (text) => text.replace(/\r\n/g, '\n');

const components = readAppJson('components.json');
const template = components.registries?.['@qiick'];

if (typeof template !== 'string') {
    console.error(
        'check-drift: components.json has no "registries": { "@qiick": … } entry.',
    );
    process.exit(1);
}

const version =
    template.match(/qiick-io\/app-ui\/([^/]+)\/public\/r\//)?.[1] ?? template;
// tsconfig.json is JSONC (comments), so read the `@/*` path with a pattern.
const aliasTarget =
    fs
        .readFileSync(path.join(appRoot, 'tsconfig.json'), 'utf8')
        .match(/"@\/\*"\s*:\s*\[\s*"([^"]+)"/)?.[1] ?? './resources/js/*';
const aliasRoot = path.posix.normalize(aliasTarget.replace(/\*$/, ''));
/** @type {Record<string, string>} */
const overrides = fs.existsSync(path.join(appRoot, OVERRIDES_FILE))
    ? readAppJson(OVERRIDES_FILE)
    : {};
/** @type {{ requiredItems?: unknown, divergences?: unknown }} */
const standards = fs.existsSync(path.join(appRoot, STANDARDS_FILE))
    ? readAppJson(STANDARDS_FILE)
    : {};
const requiredItems = standards.requiredItems ?? [];
const divergences = standards.divergences ?? {};

if (
    !Array.isArray(requiredItems) ||
    requiredItems.some((name) => typeof name !== 'string') ||
    typeof divergences !== 'object' ||
    Array.isArray(divergences) ||
    divergences === null
) {
    console.error(
        `check-drift: ${STANDARDS_FILE} needs "requiredItems" as a list of item names and "divergences" as { "<item>": "<reason>" }.`,
    );
    process.exit(1);
}

if (standards.app === true && !requiredItems.includes('roles-page')) {
    requiredItems.push('roles-page');
}

const index = await fetchRegistryJson(template, 'registry');
/** @type {string[]} */
const errors = [];
/** @type {string[]} */
const coverageErrors = [];
const usedOverrides = new Set();
const registryFiles = new Set();
const installedItems = new Set();
let checkedFiles = 0;

for (const [file, reason] of Object.entries(overrides)) {
    if (typeof reason !== 'string' || reason.trim() === '') {
        errors.push(`${OVERRIDES_FILE}: "${file}" needs a reason.`);
    }
}

for (const { name } of index.items) {
    const item = await fetchRegistryJson(template, name);
    const files = item.files.map((file) => ({
        appPath: appPathOf(file, aliasRoot),
        content: normalize(file.content),
    }));
    const isInstalled = files.some(({ appPath }) =>
        fs.existsSync(path.join(appRoot, appPath)),
    );

    if (!isInstalled) {
        continue;
    }

    installedItems.add(name);

    for (const { appPath, content } of files) {
        registryFiles.add(appPath);
        const absolutePath = path.join(appRoot, appPath);

        if (!fs.existsSync(absolutePath)) {
            // An app may leave out a file of an installed item on purpose (e.g. the
            // source app keeps that code elsewhere); the override gives the reason.
            if (appPath in overrides) {
                usedOverrides.add(appPath);
            } else {
                errors.push(`${appPath} (${name}) is missing.`);
            }

            continue;
        }

        checkedFiles++;
        const actual = normalize(fs.readFileSync(absolutePath, 'utf8'));

        if (actual === content) {
            if (appPath in overrides) {
                errors.push(
                    `${appPath} matches the registry again: remove it from ${OVERRIDES_FILE}.`,
                );
            }

            continue;
        }

        if (appPath in overrides) {
            usedOverrides.add(appPath);
            continue;
        }

        errors.push(
            `${appPath} (${name}) differs from the registry (- registry, + app):\n${lineDiff(content, actual)}`,
        );
    }
}

if (standards.app === true) {
    for (const item of ['filter-bar', 'unsaved-changes-guard']) {
        if (!installedItems.has(item)) {
            coverageErrors.push(
                `List and form patterns require @qiick/${item}.`,
            );
        }
    }
}

for (const file of Object.keys(overrides)) {
    if (!registryFiles.has(file)) {
        errors.push(
            `${OVERRIDES_FILE}: "${file}" is not a file of an installed registry item.`,
        );
    }
}

if (standards.app === true && !installedItems.has('nav-user')) {
    coverageErrors.push(
        'The authenticated shell requires @qiick/nav-user for version and bug reporting.',
    );
}

if (
    standards.patterns?.includes('org-switcher') &&
    !installedItems.has('org-switcher')
) {
    coverageErrors.push(
        'The org-switcher pattern requires @qiick/org-switcher.',
    );
}

const registryItems = new Set(index.items.map(({ name }) => name));
const seenRequiredItems = new Set();

if (standards.app === true) {
    for (const item of ['command-palette', 'keyboard-shortcuts']) {
        if (!installedItems.has(item)) {
            coverageErrors.push(
                `The authenticated shell requires @qiick/${item}.`,
            );
        }
    }
}
coverageErrors.push(
    ...checkSettingsUi({ appRoot, aliasRoot, standards, installedItems }),
);

if (standards.app === true) {
    if (!installedItems.has('setup-closed')) {
        coverageErrors.push('Closed setup requires @qiick/setup-closed.');
    }

    if (fs.existsSync(path.join(appRoot, 'app/Models/Organisation.php'))) {
        const setupPage = path.join(appRoot, aliasRoot, 'pages/auth/setup.tsx');
        const setupSource = fs.existsSync(setupPage)
            ? fs.readFileSync(setupPage, 'utf8')
            : '';

        if (
            !/\bname=["']organisation_name["']/.test(setupSource) ||
            !setupSource.includes('auth.setup.organisationName')
        ) {
            coverageErrors.push(
                'First-run setup requires the organisation_name field and auth.setup.organisationName label.',
            );
        }
    }

    const invitationPage = path.join(
        appRoot,
        aliasRoot,
        'pages/auth/accept-invitation.tsx',
    );

    if (
        fs.existsSync(invitationPage) &&
        !installedItems.has('invitation-flow')
    ) {
        coverageErrors.push(
            'The invitation acceptance page requires @qiick/invitation-flow.',
        );
    }

    const fortifyPath = path.join(appRoot, 'config/fortify.php');
    const fortifyRegistrationFindings = [];

    if (fs.existsSync(fortifyPath)) {
        const fortify = fs
            .readFileSync(fortifyPath, 'utf8')
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/^\s*(?:\/\/|#).*$/gm, '');

        if (/Features\s*::\s*registration\s*\(/.test(fortify)) {
            fortifyRegistrationFindings.push(
                'Disable public registration in config/fortify.php.',
            );
        }
    }

    const fortifyRegistrationDivergence = divergences['fortify-registration'];

    if (fortifyRegistrationDivergence === undefined) {
        coverageErrors.push(...fortifyRegistrationFindings);
    } else {
        if (fortifyRegistrationFindings.length === 0) {
            coverageErrors.push(
                'Remove stale divergence "fortify-registration".',
            );
        }

        const shapeError = authDivergenceError(
            'fortify-registration',
            fortifyRegistrationDivergence,
        );

        if (shapeError) {
            coverageErrors.push(shapeError);
            coverageErrors.push(...fortifyRegistrationFindings);
        }
    }
}

for (const name of requiredItems) {
    if (seenRequiredItems.has(name)) {
        coverageErrors.push(
            `${STANDARDS_FILE}: "${name}" is listed twice in "requiredItems".`,
        );
    }

    seenRequiredItems.add(name);

    if (!registryItems.has(name)) {
        coverageErrors.push(
            `${STANDARDS_FILE}: "${name}" in "requiredItems" is not an item of the @qiick registry ${version}.`,
        );
        continue;
    }

    const isDeclaredDivergence = name in divergences;

    if (!installedItems.has(name) && !isDeclaredDivergence) {
        coverageErrors.push(
            `${name} is a required item and is not installed: run npx shadcn add @qiick/${name}, or list it under "divergences" in ${STANDARDS_FILE} with a reason.`,
        );
    }

    // A divergence that outlives its reason turns the map into a list nobody
    // trusts, so an installed item must leave it, as an unneeded override does.
    if (installedItems.has(name) && isDeclaredDivergence) {
        coverageErrors.push(
            `${name} is installed: remove it from "divergences" in ${STANDARDS_FILE} (a file that differs belongs in ${OVERRIDES_FILE}).`,
        );
    }
}

if (standards.app === true) {
    for (const item of ['route-progress', 'error-page']) {
        if (!installedItems.has(item)) {
            coverageErrors.push(`Product feedback requires @qiick/${item}.`);
        }
    }
}

for (const [name, reason] of Object.entries(divergences)) {
    // Auth drift escapes (fortify-registration) are validated with the Fortify check.
    if (AUTH_DIVERGENCES.has(name)) {
        continue;
    }

    // Conformance check divergences are objects with reason/decision/review_by
    // (validated by the Pest suite). Registry coverage only cares about strings.
    if (
        typeof reason === 'object' &&
        reason !== null &&
        !Array.isArray(reason)
    ) {
        if (typeof reason.reason !== 'string' || reason.reason.trim() === '') {
            coverageErrors.push(
                `${STANDARDS_FILE}: conformance divergence "${name}" needs a non-empty reason.`,
            );
        }

        continue;
    }

    if (typeof reason !== 'string' || reason.trim() === '') {
        coverageErrors.push(
            `${STANDARDS_FILE}: divergence "${name}" needs a reason.`,
        );
    }

    if (!seenRequiredItems.has(name)) {
        coverageErrors.push(
            `${STANDARDS_FILE}: divergence "${name}" is not in "requiredItems".`,
        );
    }
}

if (standards.app === true) {
    if (!installedItems.has('format')) {
        coverageErrors.push('Products require @qiick/format.');
    }

    const stylesheetPath = path.join(appRoot, 'resources/css/app.css');
    const stylesheet = fs.existsSync(stylesheetPath)
        ? fs
              .readFileSync(stylesheetPath, 'utf8')
              .replace(/\/\*[\s\S]*?\*\//g, '')
        : '';
    const presetImports = [
        ...stylesheet.matchAll(
            /@import\s+(?:url\(\s*)?["'][^"']*?qiick-theme-([a-z0-9-]+)\.css["']/g,
        ),
    ].map((match) => match[1]);

    if (presetImports.length > 1) {
        coverageErrors.push(
            'The product stylesheet may import only one qiick theme preset.',
        );
    }

    if (
        /^signaculum\b/i.test(standards.uiPreset ?? '') &&
        !presetImports.includes('signaculum')
    ) {
        coverageErrors.push(
            'The Signaculum preset requires importing qiick-theme-signaculum.css.',
        );
    }
}

console.log(`check-drift: @qiick registry ${version}`);

if (errors.length > 0 || coverageErrors.length > 0) {
    console.error(`\n${[...errors, ...coverageErrors].join('\n\n')}`);

    if (errors.length > 0) {
        console.error(
            `\nInstall the registry version again (npx shadcn add @qiick/<name> --overwrite) or list the file in ${OVERRIDES_FILE} with a reason.`,
        );
    }

    process.exit(1);
}

const registryDivergentCount = Object.values(divergences).filter(
    (reason) => typeof reason === 'string',
).length;

console.log(
    `check-drift: ok (${checkedFiles} files match, ${usedOverrides.size} overridden; ${requiredItems.length - registryDivergentCount} required items installed, ${registryDivergentCount} divergent)`,
);
