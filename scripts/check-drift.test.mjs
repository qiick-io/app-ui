/**
 * Behaviour of scripts/check-drift.mjs against the committed public/r (#5, #172).
 *
 * Usage: node --test scripts/
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = path.join(root, 'scripts/check-drift.mjs');
const buttonSource = fs.readFileSync(
    path.join(root, 'registry/src/components/ui/button.tsx'),
    'utf8',
);
const utilsSource = fs.readFileSync(
    path.join(root, 'registry/src/lib/utils.ts'),
    'utf8',
);

/** A Laravel-shaped app with the button and utils items installed. */
function makeApp() {
    const app = fs.mkdtempSync(path.join(os.tmpdir(), 'qiick-drift-'));
    const write = (file, content) => {
        fs.mkdirSync(path.dirname(path.join(app, file)), { recursive: true });
        fs.writeFileSync(path.join(app, file), content);
    };

    write(
        'components.json',
        JSON.stringify({
            registries: {
                '@qiick': path.join(root, 'public/r/{name}.json'),
            },
        }),
    );
    write(
        'tsconfig.json',
        JSON.stringify({
            compilerOptions: { paths: { '@/*': ['./resources/js/*'] } },
        }),
    );
    write('resources/js/components/ui/button.tsx', buttonSource);
    write('resources/js/lib/utils.ts', utilsSource);

    return { app, write };
}

const run = (app) =>
    spawnSync(process.execPath, [script, '--cwd', app], { encoding: 'utf8' });

test('product drift requires the core command palette and shortcut help', (testContext) => {
    const { app, write } = makeApp();
    testContext.after(() => fs.rmSync(app, { recursive: true, force: true }));
    write('qiick-standards.json', JSON.stringify({ app: true }));

    const missing = run(app);
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /requires @qiick\/command-palette/);
    assert.match(missing.stderr, /requires @qiick\/keyboard-shortcuts/);

    for (const name of ['command-palette', 'keyboard-shortcuts']) {
        const item = JSON.parse(
            fs.readFileSync(
                path.join(root, 'public/r', `${name}.json`),
                'utf8',
            ),
        );

        for (const file of item.files) {
            write(
                file.target ?? file.path.replace(/^src\//, 'resources/js/'),
                file.content,
            );
        }
    }

    const installed = run(app);
    assert.doesNotMatch(
        installed.stderr,
        /The authenticated shell requires @qiick\/(?:command-palette|keyboard-shortcuts)/,
    );
});

test('passes when installed files match the registry', () => {
    const { app } = makeApp();
    const result = run(app);

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /2 files match/);
});

test('rejects stacked presets and requires the Signaculum stylesheet', (testContext) => {
    const { app, write } = makeApp();
    testContext.after(() => fs.rmSync(app, { recursive: true, force: true }));
    write(
        'qiick-standards.json',
        JSON.stringify({ app: true, uiPreset: 'Signaculum (rose)' }),
    );
    write(
        'resources/css/app.css',
        '@import "./qiick-theme-blue.css";\n@import "./qiick-theme-violet.css";',
    );
    const invalid = run(app);
    assert.equal(invalid.status, 1);
    assert.match(invalid.stderr, /only one qiick theme preset/);
    assert.match(invalid.stderr, /requires importing qiick-theme-signaculum/);
    assert.match(invalid.stderr, /require @qiick\/format/);

    for (const name of ['format', 'theme-signaculum']) {
        const item = JSON.parse(
            fs.readFileSync(
                path.join(root, 'public/r', `${name}.json`),
                'utf8',
            ),
        );

        for (const file of item.files) {
            write(
                file.target ?? file.path.replace(/^src\//, 'resources/js/'),
                file.content,
            );
        }
    }

    write(
        'resources/css/app.css',
        '@import "./qiick-theme.css";\n/* @import "./qiick-theme-blue.css"; */\n@import "./qiick-theme-signaculum.css";',
    );
    const result = run(app);
    assert.doesNotMatch(
        result.stderr,
        /only one qiick theme preset|requires importing qiick-theme-signaculum|require @qiick\/format/,
    );
});

test('fails with a diff on a changed file, passes once it is overridden', () => {
    const { app, write } = makeApp();
    const changed = buttonSource.replace('rounded-md', 'rounded-full');

    write('resources/js/components/ui/button.tsx', changed);

    const failed = run(app);

    assert.equal(failed.status, 1);
    assert.match(failed.stderr, /button\.tsx \(button\) differs/);
    assert.match(failed.stderr, /\+ \d+: .*rounded-full/);

    write(
        'app-ui.overrides.json',
        JSON.stringify({
            'resources/js/components/ui/button.tsx': 'Pill buttons',
        }),
    );

    const passed = run(app);

    assert.equal(passed.status, 0, passed.stderr);
    assert.match(passed.stdout, /1 overridden/);
});

test('an adopted organisation switcher needs the registry component', (testContext) => {
    const { app, write } = makeApp();
    testContext.after(() => fs.rmSync(app, { recursive: true, force: true }));
    write(
        'qiick-standards.json',
        JSON.stringify({ patterns: ['org-switcher'] }),
    );

    const missing = run(app);
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /requires @qiick\/org-switcher/);

    const item = JSON.parse(
        fs.readFileSync(path.join(root, 'public/r/org-switcher.json'), 'utf8'),
    );
    for (const file of item.files) {
        write(file.path.replace(/^src\//, 'resources/js/'), file.content);
    }

    const installed = run(app);
    assert.equal(installed.status, 0, installed.stderr);
});

test('fails on an override that is no longer needed', () => {
    const { app, write } = makeApp();

    write(
        'app-ui.overrides.json',
        JSON.stringify({ 'resources/js/lib/utils.ts': 'Old change' }),
    );

    const result = run(app);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /matches the registry again/);
});

test('auth drift rejects public registration and recognizes the roles divergence', (testContext) => {
    const { app, write } = makeApp();
    testContext.after(() => fs.rmSync(app, { recursive: true, force: true }));
    write('qiick-standards.json', JSON.stringify({ app: true }));
    write(
        'config/fortify.php',
        '<?php return ["features" => [Features::registration()]];',
    );
    write(
        'resources/js/pages/auth/accept-invitation.tsx',
        '// Product auth wrapper',
    );

    const missing = run(app);
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /Disable public registration/);
    assert.match(missing.stderr, /requires @qiick\/setup-closed/);
    assert.match(missing.stderr, /requires @qiick\/invitation-flow/);
    assert.match(missing.stderr, /roles-page is a required item/);

    write('config/fortify.php', '<?php return ["features" => []];');
    write(
        'qiick-standards.json',
        JSON.stringify({
            app: true,
            divergences: { 'roles-page': 'Organisation access' },
        }),
    );
    for (const name of ['setup-closed', 'invitation-flow']) {
        const item = JSON.parse(
            fs.readFileSync(
                path.join(root, 'public/r', `${name}.json`),
                'utf8',
            ),
        );

        for (const file of item.files) {
            write(file.path.replace(/^src\//, 'resources/js/'), file.content);
        }
    }

    const installed = run(app);
    assert.doesNotMatch(
        installed.stderr,
        /Disable public registration|requires @qiick\/(?:setup-closed|invitation-flow)|roles-page is a required item/,
    );
});

test('auth drift checks the organisation field in first-run setup for products with organisations', (testContext) => {
    const { app, write } = makeApp();
    testContext.after(() => fs.rmSync(app, { recursive: true, force: true }));
    write('qiick-standards.json', JSON.stringify({ app: true }));
    write('app/Models/Organisation.php', '<?php class Organisation {}');

    assert.match(
        run(app).stderr,
        /First-run setup requires the organisation_name field/,
    );

    write(
        'resources/js/pages/auth/setup.tsx',
        '<SetupField name="organisation_name" label={t("auth.setup.organisationName")} />',
    );

    assert.doesNotMatch(
        run(app).stderr,
        /First-run setup requires the organisation_name field/,
    );
});

test('auth drift accepts a dated fortify-registration divergence and rejects incomplete or stale ones', (testContext) => {
    const { app, write } = makeApp();
    testContext.after(() => fs.rmSync(app, { recursive: true, force: true }));
    write(
        'config/fortify.php',
        '<?php return ["features" => [Features::registration()]];',
    );

    const fortifyRegistration = {
        reason: 'Externa keeps an opt-in registration setting until 2.0.',
        decision: 'https://github.com/qiick-io/app-ui/issues/396',
        review_by: '2099-12-31',
    };
    const withFortifyRegistration = (divergence = fortifyRegistration) =>
        JSON.stringify({
            app: true,
            divergences: { 'fortify-registration': divergence },
        });

    write('qiick-standards.json', withFortifyRegistration());
    const accepted = run(app);
    assert.doesNotMatch(accepted.stderr, /Disable public registration/);
    assert.doesNotMatch(
        accepted.stderr,
        /stale divergence "fortify-registration"|needs reason, decision/,
    );

    write(
        'qiick-standards.json',
        withFortifyRegistration({ ...fortifyRegistration, decision: '' }),
    );
    const incomplete = run(app);
    assert.equal(incomplete.status, 1);
    assert.match(incomplete.stderr, /needs reason, decision/);
    assert.match(incomplete.stderr, /Disable public registration/);

    write(
        'qiick-standards.json',
        withFortifyRegistration({
            ...fortifyRegistration,
            review_by: '2000-12-31',
        }),
    );
    const expired = run(app);
    assert.equal(expired.status, 1);
    assert.match(expired.stderr, /expired on 2000-12-31/);
    assert.match(expired.stderr, /Disable public registration/);

    write('config/fortify.php', '<?php return ["features" => []];');
    write('qiick-standards.json', withFortifyRegistration());
    const stale = run(app);
    assert.equal(stale.status, 1);
    assert.match(
        stale.stderr,
        /Remove stale divergence "fortify-registration"/,
    );
});

test('fails on a missing file of an installed item, passes once it is overridden', () => {
    const { app, write } = makeApp();
    const pageLayout = JSON.parse(
        fs.readFileSync(path.join(root, 'public/r/page-layout.json'), 'utf8'),
    );

    write(
        'resources/js/components/layout/page-layout.tsx',
        pageLayout.files[0].content,
    );

    const failed = run(app);

    assert.equal(failed.status, 1);
    assert.match(failed.stderr, /list-per-page\.ts \(page-layout\) is missing/);

    write(
        'app-ui.overrides.json',
        JSON.stringify({
            'resources/js/lib/list-per-page.ts': 'Kept in another module',
            'resources/js/lib/pagination-window.ts': 'Kept in another module',
        }),
    );

    const passed = run(app);

    assert.equal(passed.status, 0, passed.stderr);
    assert.match(passed.stdout, /2 overridden/);
});

test('passes when every required item is installed', () => {
    const { app, write } = makeApp();

    write(
        'qiick-standards.json',
        JSON.stringify({ requiredItems: ['button', 'utils'] }),
    );

    const result = run(app);

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /2 required items installed, 0 divergent/);
});

test('product drift requires the shared filter bar and unsaved changes guard', (testContext) => {
    const { app, write } = makeApp();
    testContext.after(() => fs.rmSync(app, { recursive: true, force: true }));
    write('qiick-standards.json', JSON.stringify({ app: true }));

    const missing = run(app);
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /require @qiick\/filter-bar/);
    assert.match(missing.stderr, /require @qiick\/unsaved-changes-guard/);

    for (const name of ['filter-bar', 'unsaved-changes-guard']) {
        const item = JSON.parse(
            fs.readFileSync(
                path.join(root, 'public/r', `${name}.json`),
                'utf8',
            ),
        );

        for (const file of item.files) {
            write(file.path.replace(/^src\//, 'resources/js/'), file.content);
        }
    }

    const installed = run(app);
    assert.doesNotMatch(installed.stderr, /List and form patterns require/);
    assert.doesNotMatch(installed.stderr, /differs from the registry/);
});

test('fails on a required item that is not installed, passes once it is a divergence', () => {
    const { app, write } = makeApp();

    write(
        'qiick-standards.json',
        JSON.stringify({ requiredItems: ['button', 'page-layout'] }),
    );

    const failed = run(app);

    assert.equal(failed.status, 1);
    assert.match(
        failed.stderr,
        /page-layout is a required item and is not installed: .*"divergences" in qiick-standards\.json/,
    );

    write(
        'qiick-standards.json',
        JSON.stringify({
            requiredItems: ['button', 'page-layout'],
            divergences: { 'page-layout': 'Lists use the old table' },
        }),
    );

    const passed = run(app);

    assert.equal(passed.status, 0, passed.stderr);
    assert.match(passed.stdout, /1 required items installed, 1 divergent/);
});

test('fails on a divergence whose item is installed', () => {
    const { app, write } = makeApp();

    write(
        'qiick-standards.json',
        JSON.stringify({
            requiredItems: ['button'],
            divergences: { button: 'Old reason' },
        }),
    );

    const result = run(app);

    assert.equal(result.status, 1);
    assert.match(
        result.stderr,
        /button is installed: remove it from "divergences" in qiick-standards\.json/,
    );
});

test('product drift requires route progress options and shared browser errors', (testContext) => {
    const { app, write } = makeApp();
    testContext.after(() => fs.rmSync(app, { recursive: true, force: true }));
    write('qiick-standards.json', JSON.stringify({ app: true }));

    const missing = run(app);
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /requires @qiick\/route-progress/);
    assert.match(missing.stderr, /requires @qiick\/error-page/);

    for (const name of ['route-progress', 'error-page']) {
        const item = JSON.parse(
            fs.readFileSync(
                path.join(root, 'public/r', `${name}.json`),
                'utf8',
            ),
        );

        for (const file of item.files) {
            write(file.path.replace(/^src\//, 'resources/js/'), file.content);
        }
    }

    const installed = run(app);
    assert.doesNotMatch(installed.stderr, /Product feedback requires/);
    assert.doesNotMatch(installed.stderr, /differs from the registry/);
});

test('fails on an unknown required item and on a divergence that is not required or has no reason', () => {
    const { app, write } = makeApp();

    write(
        'qiick-standards.json',
        JSON.stringify({
            requiredItems: ['no-such-item'],
            divergences: { 'page-layout': ' ' },
        }),
    );

    const result = run(app);

    assert.equal(result.status, 1);
    assert.match(
        result.stderr,
        /"no-such-item" in "requiredItems" is not an item/,
    );
    assert.match(result.stderr, /divergence "page-layout" needs a reason/);
    assert.match(
        result.stderr,
        /divergence "page-layout" is not in "requiredItems"/,
    );
});

const settingsLayout = 'resources/js/layouts/settings/layout.tsx';
const apiKeyPage = 'resources/js/pages/settings/api-keys.tsx';
const splitApiKeyForm =
    'resources/js/components/brain/api-key-create-dialog.tsx';
const settingsNav = 'resources/js/layouts/settings/settings-navigation.json';
const settingsManifest = JSON.parse(
    fs.readFileSync(
        path.join(root, 'playground/src/screens/settings-navigation.json'),
        'utf8',
    ),
);
const installedSettingsItems = [
    'settings-navigation',
    'api-key-form',
    'api-key-scope-picker',
    'api-key-list-row',
    'api-key-secret-dialog',
    'api-key-scopes',
    'date-picker',
];

const settingsLayoutSource = `
import { SettingsNavigation, settingsNavigationIcons } from '@/components/settings-navigation';
import navigation from './settings-navigation.json';
export default function Layout() {
    return <SettingsNavigation navigation={navigation} links={{
        profile: { href: '/settings/profile', icon: settingsNavigationIcons.profile },
        'report-a-bug': { href: '/support', icon: settingsNavigationIcons['report-a-bug'] },
    }} />;
}
`;

const apiKeyPageSource = `
import { ApiKeyForm } from '@/components/api-keys/api-key-form';
import { ApiKeyRevokeDialog, useApiKeyColumns } from '@/components/api-keys/api-key-list-row';
import { ApiKeySecretDialog } from '@/components/api-keys/api-key-secret-dialog';
export default function ApiKeys() {
    const columns = useApiKeyColumns<ApiKeyListRow>({ onRevoke, timeZone: 'UTC' });
    return <>
        <ApiKeyForm />
        <ApiKeySecretDialog />
        <ApiKeyRevokeDialog />
    </>;
}
`;

/** Stub every standard settings page so the drift check can require real files. */
function writeSettingsPageStubs(write, navigation) {
    for (const group of navigation.groups) {
        if (group.id === 'domain') {
            continue;
        }

        for (const item of group.items) {
            if (item.id === 'api-keys') {
                continue;
            }

            write(
                `resources/js/pages/settings/${item.id}.tsx`,
                `export default function ${item.id.replaceAll(/-([a-z])/g, (_, letter) => letter.toUpperCase())}Page() {\n    return null;\n}\n`,
            );
        }
    }
}

/** Check the real registry artifacts with a route, layout and manifest that a product owns. */
function makeSettingsApp(testContext, { withItems = true } = {}) {
    const { app, write } = makeApp();
    testContext.after(() => fs.rmSync(app, { recursive: true, force: true }));
    const navigation = structuredClone(settingsManifest);

    write(settingsLayout, settingsLayoutSource);
    write(settingsNav, JSON.stringify(navigation));
    write(apiKeyPage, apiKeyPageSource);
    writeSettingsPageStubs(write, navigation);

    if (withItems) {
        for (const name of installedSettingsItems) {
            const item = JSON.parse(
                fs.readFileSync(
                    path.join(root, 'public/r', `${name}.json`),
                    'utf8',
                ),
            );

            for (const file of item.files) {
                write(
                    file.target ?? file.path.replace(/^src\//, 'resources/js/'),
                    file.content,
                );
            }
        }
    }

    return { app, write, navigation };
}

test('settings drift accepts the one settings map with Account API keys', (testContext) => {
    const { app, write } = makeSettingsApp(testContext);
    write(
        'qiick-standards.json',
        JSON.stringify({ requiredItems: installedSettingsItems }),
    );
    const result = run(app);

    assert.equal(result.status, 0, result.stderr);
});

test('settings drift requires Connected apps in Account and personal theme inside Profile', (testContext) => {
    const { app, write, navigation } = makeSettingsApp(testContext);
    navigation.groups
        .find(({ id }) => id === 'access')
        .items.push(
            {
                id: 'connected-apps',
                label: 'Connected apps',
                icon: 'AppWindow',
            },
            { id: 'personal-theme', label: 'Personal theme', icon: 'Palette' },
        );
    write(settingsNav, JSON.stringify(navigation));

    const result = run(app);

    assert.equal(result.status, 1);
    assert.match(
        result.stderr,
        /Connected apps does not belong in the Access group|appears more than once/,
    );
    assert.match(
        result.stderr,
        /personal theme control inside Account → Profile/,
    );
});

test('settings drift rejects MCP and Webhooks as separate nav items', (testContext) => {
    const { app, write, navigation } = makeSettingsApp(testContext);
    navigation.groups
        .find(({ id }) => id === 'access')
        .items.push({ id: 'mcp', label: 'MCP', icon: 'Plug' });
    write(settingsNav, JSON.stringify(navigation));
    assert.match(
        run(app).stderr,
        /Webhooks and the MCP server switch belong on Instance → Integrations/,
    );

    navigation.groups.find(({ id }) => id === 'access').items.pop();
    navigation.groups
        .find(({ id }) => id === 'instance')
        .items.push({ id: 'webhooks', label: 'Webhooks', icon: 'Webhook' });
    write(settingsNav, JSON.stringify(navigation));
    assert.match(
        run(app).stderr,
        /Webhooks and the MCP server switch belong on Instance → Integrations/,
    );
});

test('settings drift requires standard pages and allows only Tools as absent', (testContext) => {
    const { app, write, navigation } = makeSettingsApp(testContext);
    const account = navigation.groups.find(({ id }) => id === 'account');
    account.items = account.items.filter(({ id }) => id !== 'sessions');
    write(settingsNav, JSON.stringify(navigation));

    assert.match(run(app).stderr, /Settings account needs Sessions/);

    write(
        'qiick-standards.json',
        JSON.stringify({
            settingsUi: {
                absentPages: {
                    sessions: {
                        reason: 'Sessions page not shipped yet.',
                        decision:
                            'https://github.com/qiick-io/app-ui/issues/394',
                        review_by: '2099-12-31',
                    },
                },
            },
        }),
    );
    assert.match(run(app).stderr, /absentPages "sessions" is not allowed/);

    const restored = structuredClone(settingsManifest);
    restored.groups.find(({ id }) => id === 'ai').items = restored.groups
        .find(({ id }) => id === 'ai')
        .items.filter(({ id }) => id !== 'tools');
    write(settingsNav, JSON.stringify(restored));
    write(
        'qiick-standards.json',
        JSON.stringify({
            settingsUi: {
                absentPages: {
                    tools: {
                        reason: 'No write tools UI yet.',
                        decision:
                            'https://github.com/qiick-io/app-ui/issues/394',
                        review_by: '2099-12-31',
                    },
                },
            },
        }),
    );
    const result = run(app);

    assert.equal(result.status, 0, result.stderr);
});

test('settings drift rejects duplicate labels and AI General', (testContext) => {
    const { app, write, navigation } = makeSettingsApp(testContext);
    navigation.groups.find(({ id }) => id === 'ai').items = [
        { id: 'ai-general', label: 'General', icon: 'Bot' },
    ];
    write(settingsNav, JSON.stringify(navigation));

    const result = run(app);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /Use Models \(id "models"\)/);
    assert.match(
        result.stderr,
        /labels must be unique|"General" is used more than once/,
    );
});

test('settings drift voids API keys outside Account and Jobs under Access', (testContext) => {
    const { app, write, navigation } = makeSettingsApp(testContext);
    const account = navigation.groups.find(({ id }) => id === 'account');
    const access = navigation.groups.find(({ id }) => id === 'access');
    const [apiKeys] = account.items.splice(-1, 1);
    access.items.push(apiKeys, {
        id: 'jobs',
        label: 'Jobs',
        icon: 'ListTodo',
    });
    navigation.apiKeyLocation = 'access';
    write(settingsNav, JSON.stringify(navigation));

    const result = run(app);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /API keys live only under Account/);
    assert.match(
        result.stderr,
        /Jobs does not belong in the Access group|Settings Access order/,
    );

    write(
        'qiick-standards.json',
        JSON.stringify({
            settingsUi: {
                divergences: {
                    'api-key-domain-location': {
                        reason: 'old placement',
                        decision: 'https://example.com',
                        review_by: '2099-12-31',
                    },
                },
            },
        }),
    );
    assert.match(
        run(app).stderr,
        /Divergence "api-key-domain-location" is void/,
    );
});

test('settings drift requires the shared item files and actual usage on the route', (testContext) => {
    const { app, write } = makeSettingsApp(testContext, { withItems: false });
    write(
        settingsLayout,
        settingsLayoutSource.replace(
            'navigation={navigation}',
            'navigation={otherNavigation}',
        ),
    );
    write(
        apiKeyPage,
        apiKeyPageSource.replace('<ApiKeyForm />', '{/* <ApiKeyForm /> */}'),
    );
    const result = run(app);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /requires the installed @qiick\/api-key-form/);
    assert.match(result.stderr, /requires the installed @qiick\/date-picker/);
    assert.match(
        result.stderr,
        /requires the installed @qiick\/settings-navigation/,
    );
    assert.match(
        result.stderr,
        /must use ApiKeyForm from @qiick\/api-key-form/,
    );
    assert.match(
        result.stderr,
        /must render the imported settings-navigation.json/,
    );
});

test('settings drift catches wrong names, order, appearance placement and duplicate key links', (testContext) => {
    const { app, write, navigation } = makeSettingsApp(testContext);
    const account = navigation.groups.find(({ id }) => id === 'account');
    const instance = navigation.groups.find(({ id }) => id === 'instance');
    const access = navigation.groups.find(({ id }) => id === 'access');
    instance.label = 'Project';
    instance.items.find(({ id }) => id === 'authentication-security').label =
        'Authentication & security';
    const appearanceIndex = instance.items.findIndex(
        ({ id }) => id === 'appearance',
    );
    const [appearance] = instance.items.splice(appearanceIndex, 1);
    account.items.push(appearance, {
        id: 'api-keys',
        label: 'API Keys',
        icon: 'KeyRound',
    });
    account.items.find(({ id }) => id === 'sessions').label =
        'Browser sessions';
    access.items.reverse();
    navigation.groups = [account, access, instance];
    navigation.footer.label = 'Report a bug';
    write(settingsNav, JSON.stringify(navigation));
    const result = run(app);

    assert.equal(result.status, 1);
    for (const finding of [
        /Settings group order/,
        /must be labelled "Instance"/,
        /must be labelled "Authentication & Security"/,
        /Appearance does not belong/,
        /Use Sessions/,
        /appears more than once/,
        /must be labelled "API keys"/,
        /Settings Access order/,
        /must end with the "Report a Bug" footer/,
    ]) {
        assert.match(result.stderr, finding);
    }
});

test('settings drift accepts imported split components and rejects unrelated source files', (testContext) => {
    const { app, write } = makeSettingsApp(testContext);
    write(
        'qiick-standards.json',
        JSON.stringify({
            settingsUi: { apiKeys: [apiKeyPage, splitApiKeyForm] },
        }),
    );
    write(
        splitApiKeyForm,
        `
        import { ApiKeyForm } from '@/components/api-keys/api-key-form';
        export const ApiKeyCreateDialog = () => <ApiKeyForm />;
    `,
    );
    const pageSource = apiKeyPageSource
        .replace(
            "import { ApiKeyForm } from '@/components/api-keys/api-key-form';",
            '',
        )
        .replace('<ApiKeyForm />', '<ApiKeyCreateDialog />');
    write(apiKeyPage, pageSource);

    const unrelated = run(app);
    assert.equal(unrelated.status, 1);
    assert.match(unrelated.stderr, /route page does not import/);

    write(
        apiKeyPage,
        `import { ApiKeyCreateDialog } from '@/components/brain/api-key-create-dialog';\n${pageSource}`,
    );
    const result = run(app);

    assert.equal(result.status, 0, result.stderr);
});

test('settings drift requires dated decisions for divergences and rejects stale exceptions', (testContext) => {
    const { app, write } = makeSettingsApp(testContext);
    write(apiKeyPage, apiKeyPageSource.replace('<ApiKeyRevokeDialog />', ''));
    const divergence = {
        reason: 'Finish migrating an existing revoke dialog.',
        decision: 'https://github.com/qiick-io/app-ui/issues/361',
        review_by: '2099-12-31',
    };
    const declare = (details) =>
        write(
            'qiick-standards.json',
            JSON.stringify({
                settingsUi: { divergences: { 'api-keys-flow': details } },
            }),
        );

    declare({ ...divergence, decision: '' });
    assert.match(run(app).stderr, /needs reason, decision/);
    declare({ ...divergence, review_by: '2099-02-31' });
    assert.match(run(app).stderr, /needs a valid review_by date/);
    declare({ ...divergence, review_by: '2000-12-31' });
    assert.match(run(app).stderr, /expired on 2000-12-31/);
    declare(divergence);
    const permitted = run(app);
    assert.equal(permitted.status, 0, permitted.stderr);

    write(apiKeyPage, apiKeyPageSource);
    assert.match(run(app).stderr, /Remove stale divergence "api-keys-flow"/);
});

test('settings drift rejects unknown items in standard groups', (testContext) => {
    const { app, write, navigation } = makeSettingsApp(testContext);
    navigation.groups
        .find(({ id }) => id === 'instance')
        .items.push({ id: 'billing', label: 'Billing', icon: 'Wallet' });
    write(settingsNav, JSON.stringify(navigation));

    const result = run(app);

    assert.equal(result.status, 1);
    assert.match(
        result.stderr,
        /"billing" is not a fleet page; put product-specific pages only in the domain group/,
    );
});

test('settings drift requires a real page file for each standard nav item', (testContext) => {
    const { app, write } = makeSettingsApp(testContext);
    fs.rmSync(path.join(app, 'resources/js/pages/settings/sessions.tsx'));

    const result = run(app);

    assert.equal(result.status, 1);
    assert.match(
        result.stderr,
        /Settings page for "sessions" is missing under pages\/settings/,
    );
});

test('settings drift uses settingsUi.apiKeys[0] as the Account route page', (testContext) => {
    const { app, write } = makeSettingsApp(testContext);
    const indexRoute = 'resources/js/pages/settings/api-keys/index.tsx';
    write(
        apiKeyPage,
        'export default function StaleApiKeys() { return null; }',
    );
    write(
        splitApiKeyForm,
        `
        import { ApiKeyForm } from '@/components/api-keys/api-key-form';
        export const ApiKeyCreateDialog = () => <ApiKeyForm />;
    `,
    );
    write(
        indexRoute,
        `
        import { ApiKeyCreateDialog } from '@/components/brain/api-key-create-dialog';
        import { ApiKeyRevokeDialog, useApiKeyColumns } from '@/components/api-keys/api-key-list-row';
        import { ApiKeySecretDialog } from '@/components/api-keys/api-key-secret-dialog';
        export default function ApiKeys() {
            const columns = useApiKeyColumns({ onRevoke() {}, timeZone: 'UTC' });
            return <>
                <ApiKeyCreateDialog />
                <ApiKeySecretDialog />
                <ApiKeyRevokeDialog />
            </>;
        }
    `,
    );
    write(
        'qiick-standards.json',
        JSON.stringify({
            settingsUi: { apiKeys: [indexRoute, splitApiKeyForm] },
        }),
    );

    const result = run(app);

    assert.equal(result.status, 0, result.stderr);

    write(
        'qiick-standards.json',
        JSON.stringify({
            settingsUi: {
                apiKeys: [
                    'resources/js/pages/admin/api-keys/index.tsx',
                    splitApiKeyForm,
                ],
            },
        }),
    );
    assert.match(
        run(app).stderr,
        /settingsUi\.apiKeys\[0\] must be the Account settings API key route/,
    );
});

test('the workflow compares with the checked-out registry, without a download', (testContext) => {
    const { app, write } = makeApp();
    testContext.after(() => fs.rmSync(app, { recursive: true, force: true }));
    const workflow = fs.readFileSync(
        path.join(root, '.github/workflows/drift-check.yml'),
        'utf8',
    );
    const command = workflow
        .match(
            /name: Compare the app with the registry[\s\S]*?run: \|\n((?: {10}.*\n)+)/,
        )[1]
        .replace(/^ {10}/gm, '');
    const tag = 'v0.0.0-test';

    write(
        'components.json',
        JSON.stringify({
            registries: {
                '@qiick': `https://raw.githubusercontent.com/qiick-io/app-ui/${tag}/public/r/{name}.json`,
            },
        }),
    );
    // Only what the workflow checks out, so a file it forgets fails here.
    const checkout = path.join(app, '.app-ui/qiick-io/app-ui', tag);

    for (const directory of workflow
        .match(/sparse-checkout: \|\n((?: {12}.*\n)+)/)[1]
        .trim()
        .split(/\s+/)) {
        fs.cpSync(path.join(root, directory), path.join(checkout, directory), {
            recursive: true,
        });
    }

    const runWorkflowStep = () =>
        spawnSync('bash', ['-e', '-c', command], {
            cwd: app,
            encoding: 'utf8',
            env: {
                ...process.env,
                APP_UI: path.join(app, '.app-ui'),
                TAG: tag,
                NODE_OPTIONS:
                    '--import=data:text/javascript,globalThis.fetch=()=>{throw(Error(`download`))}',
            },
        });
    const matching = runWorkflowStep();

    assert.equal(matching.status, 0, matching.stderr);
    assert.match(matching.stdout, /2 files match/);

    write('resources/js/components/ui/button.tsx', 'changed');
    const changed = runWorkflowStep();

    assert.equal(changed.status, 1);
    assert.match(changed.stderr, /button\.tsx \(button\) differs/);
    assert.ok(changed.stdout.includes(`@qiick registry ${tag}`));
});
