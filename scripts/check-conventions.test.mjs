import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import {
    dependabotExcludeGlobForFixtureRoot,
    dependabotUpdateOverlapsFixture,
    fixtureLockProbePaths,
    gitignoreIgnoresCommittedPath,
    findAiReadableDocsViolations,
    findConventionViolations,
    findCraClassificationViolations,
    findErrorCodeRegistryErrors,
    findErrorCodeViolations,
    findExpandContractViolations,
    generatedIndexNames,
    parseDependabotUpdateEntries,
    parseRobotsGroups,
    readErrorCodeRegistry,
    validateSupplyChainFixturePaths,
} from '../standards/scripts/check-conventions.mjs';

/**
 * A temporary repo: composer.json named after the package plus the given files.
 * @param {Record<string, string>} files - relative path => content
 * @param {string} [composerName]
 */
function makeRepo(files, composerName = 'qiick/laravel-demo') {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'qiick-conventions-'));

    fs.writeFileSync(
        path.join(root, 'composer.json'),
        JSON.stringify({ name: composerName }),
    );

    for (const [relativePath, content] of Object.entries(files)) {
        fs.mkdirSync(path.dirname(path.join(root, relativePath)), {
            recursive: true,
        });
        fs.writeFileSync(path.join(root, relativePath), content);
    }

    return root;
}

/** A package that follows every convention the checks read. */
const conformingPackage = {
    'config/demo.php':
        "<?php return ['enabled' => env('DEMO_ENABLED', true), 'locale' => env('APP_FALLBACK_LOCALE')];",
    'tests/SchemaCheckTest.php': `<?php
it('rejects a stale live schema', function (): void {
    Schema::table('demo_tokens', fn (Blueprint $table) => $table->dropColumn('organisation_id'));
    $this->artisan('demo:check')->assertFailed();
})->group('schema-validation');
`,
    'tests/DisabledTest.php': "<?php config(['demo.enabled' => false]);",
    'src/Console/CheckCommand.php':
        "<?php final class CheckCommand { protected $signature = 'demo:check'; }",
    'src/Console/PruneTokensCommand.php': `<?php
final class PruneTokensCommand {
    protected $signature = 'demo:prune-tokens {--dry-run : Count only}';
    public function handle() { Token::query()->where('expires_at', '<', now('UTC'))->chunkById(500, fn ($tokens) => null); }
}`,
    'src/DemoServiceProvider.php': `<?php
final class DemoServiceProvider {
    public function boot() {
        $this->callAfterResolving(Schedule::class, fn ($schedule) => $schedule->command('demo:prune-tokens')->daily()->onOneServer());
        Log::info('Token pruned', ['request_id' => $id, 'public_id' => $token->public_id]);
    }
}`,
    'src/Events/TokenPrunedEvent.php': '<?php final class TokenPrunedEvent {}',
    'src/Contracts/TokenStore.php': '<?php interface TokenStore {}',
    'src/Testing/InMemoryTokenStore.php':
        '<?php final class InMemoryTokenStore { private static $tokens = []; }',
    'docs/public-api.md':
        '# Public API\n\n## Deprecation policy\n\nRemoval in majors only.\n',
    'tests/Arch/PublicApiTest.php':
        "<?php file_get_contents(__DIR__.'/../../docs/public-api.md');",
    'docs/security-checklist.md':
        '| # | Property | Covering test | Status |\n| --- | --- | --- | --- |\n',
    'docs/decisions/2026-11-24-token-lifetime.md':
        '# 2026-11-24: Token lifetime\n\nWhy.\n',
    'CHANGELOG.md':
        '# Changelog\n\n## [Unreleased]\n\n## [1.0.0] - 2026-11-24\n\n[1.0.0]: https://github.com/qiick-io/laravel-demo/compare/v0.9.0...v1.0.0\n',
    'UPGRADING.md': '# Upgrading\n\n## From 0.9.0 to 1.0.0\n',
    'composer.json': JSON.stringify({
        name: 'qiick/laravel-demo',
        require: { 'qiick/laravel-outbound': '^1.0' },
    }),
    '.github/workflows/ci.yml':
        'jobs:\n  test:\n    steps:\n      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2\n      - uses: ./.github/actions/setup\n      - run: composer audit\n',
    '.github/dependabot.yml':
        'version: 2\nupdates:\n  - package-ecosystem: composer\n    directory: /\n  - package-ecosystem: github-actions\n    directory: /\n',
    'tests/Pest.php':
        '<?php\nbeforeEach(function () {\n    Http::preventStrayRequests();\n    Process::preventStrayProcesses();\n});\n',
    '.github/workflows/release.yml':
        "on:\n  push:\n    tags: ['v*']\njobs:\n  signed-tag:\n    uses: qiick-io/app-ui/.github/workflows/signed-tag.yml@11bd71901bbe5b1630ceea73d27597364c9af683 # v0.14.0\n",
    '.github/workflows/release-sbom.yml':
        'on:\n  release:\n    types: [published]\njobs:\n  release-sbom:\n    uses: qiick-io/app-ui/.github/workflows/release-sbom.yml@11bd71901bbe5b1630ceea73d27597364c9af683 # v0.16.0\n    permissions:\n      contents: write\n      id-token: write\n      attestations: write\n',
    '.github/workflows/reuse.yml':
        'on: pull_request\njobs:\n  reuse:\n    uses: qiick-io/app-ui/.github/workflows/reuse.yml@11bd71901bbe5b1630ceea73d27597364c9af683 # v0.16.0\n',
    'SECURITY.md':
        '# Security policy\n\n## Supported versions\n\n| 1.x | Yes | 2031-11-24 |\n\n## Reporting a vulnerability\n\nUse GitHub private vulnerability reporting.\n\n## Security updates\n\nEvery advisory carries a CVE ID.\n',
    'GOVERNANCE.md': `# Governance

## Regulatory role

### Current classification

The publisher distributes non-commercial FOSS outside the CRA market scope.

### Reporting owner

The maintainer reports under Article 14 if manufacturer scope applies later.

### Revisit triggers

Revisit when paid EU distribution starts or a legal entity is incorporated.
`,
    'CODE_OF_CONDUCT.md':
        '# Contributor Covenant Code of Conduct\n\nAdapted from the Contributor Covenant, version 2.1.\n',
    'CONTRIBUTING.md': '# Contributing\n',
    'README.md':
        '[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/1/badge)](https://www.bestpractices.dev/projects/1)\n',
    'REUSE.toml': 'version = 1\n',
    'docs/README.md':
        '# Documentation\n\n## Tutorials\n\n## How-to guides\n\n## Reference\n\n## Explanation\n',
    'database/migrations/2026_11_24_000000_create_demo_tokens_table.php': `<?php
Schema::create('demo_tokens', function (Blueprint $table) {
    $table->id();
    $table->uuid('public_id')->unique();
    $table->uuid('organisation_id')->nullable()->index();
    $table->json('metadata')->nullable();
    $table->dateTime('expires_at')->index();
    $table->timestamp('revoked_at')->nullable();
});`,
};

/** The files every repo keeps whatever its kind (F36, F43–F45). */
const sharedRepoFiles = Object.fromEntries(
    [
        '.github/workflows/release-sbom.yml',
        '.github/workflows/reuse.yml',
        'GOVERNANCE.md',
        'CODE_OF_CONDUCT.md',
        'CONTRIBUTING.md',
        'README.md',
        'REUSE.toml',
        'docs/README.md',
    ].map((relativePath) => [relativePath, conformingPackage[relativePath]]),
);
const traceabilityTemplate = fs.readFileSync(
    new URL('../standards/templates/security-traceability.md', import.meta.url),
    'utf8',
);
const evidencedTraceabilityPage = traceabilityTemplate.replaceAll(
    /\| Gap +\| [^|]*\|$/gm,
    '| Covered | `PolicyTest.php` proves it. |',
);

/** Every staged convention (F36–F45, F57) adopted, so their findings fail. */
const stagedIds = [
    'F36',
    'F37',
    'F38',
    'F39',
    'F40',
    'F41',
    'F42',
    'F43',
    'F44',
    'F45',
    'F57',
];

/** Limit fixtures to the product UI checks so unrelated standards cannot mask a result. */
function productUiErrors(files, config = { app: true }) {
    return findConventionViolations(makeRepo(files), config, {
        today: '2026-12-05',
    }).filter((error) => /\bF(?:48|49|50)\b/.test(error));
}

test('F48 rejects native date and time inputs in TSX, JavaScript and Blade', () => {
    const errors = productUiErrors({
        'resources/js/pages/form.tsx': `// Native fields live in the fixture below.
            <Input placeholder="A > B"
                type="date" />
            <input type={'datetime-local'} />
            <Field.Input type={\`week\`} />`,
        'resources/js/forms.jsx': 'const control = <input type="time" />;',
        'resources/views/settings.blade.php':
            '<x-form.input :type="\'month\'" />',
        'resources/views/markup.blade.php': '<INPUT TYPE=date>',
    });

    assert.equal(errors.length, 6);
    for (const type of ['date', 'datetime-local', 'week', 'time', 'month']) {
        assert.ok(
            errors.some((error) => error.includes(`native type="${type}"`)),
        );
    }
    assert.ok(
        errors.some((error) => error.includes('resources/js/pages/form.tsx:2')),
    );
    assert.ok(errors.every((error) => error.includes('F48')));
});

test('F48 rejects unresolved bound types and parenthesized native literals', () => {
    const errors = productUiErrors({
        'resources/js/pages/form.tsx': [
            'const dynamic = <Input type={dateType} />;',
            'const conditional = <input type={isDate ? "date" : "text"} />;',
            'const asserted = <Input type={("month" as const)} />;',
            'const nested = <Input type={chooseType({ config: { default: "time" } })} />;',
            'const child = <Field hint={<Input type={dateType} />} />;',
            'const paired = <Input type="date"></Input>;',
            "const text = <p>Don't use <Input type={dateType} /> here.</p>;",
        ].join('\n'),
        'resources/js/pages/form.jsx':
            'const control = <Input type={inputType} />;',
        'resources/views/settings.blade.php': [
            '<x-form.input :type="$type" />',
            '<input type="{{ $type }}">',
            '<input @if($count > 1) required @endif type="week">',
        ].join('\n'),
        'resources/js/pages/filter.vue':
            '<template><input v-bind:type="inputType"></template>',
    });

    assert.equal(errors.length, 12);
    assert.ok(
        errors.some((error) =>
            error.includes('form.tsx:3 uses native type="month"'),
        ),
    );
    assert.ok(
        errors.every((error) =>
            /uses native type|cannot prove.*type/.test(error),
        ),
    );
});

test('F48 ignores markup examples inside source literals and accepts proven safe types', () => {
    assert.deepEqual(
        productUiErrors({
            'resources/js/examples.js': [
                `const singleQuoted = '<input type="date">';`,
                `const doubleQuoted = "<input type='week'>";`,
                'const template = `Avoid <input type="time">`;',
                'const nested = `${`Avoid <input type="datetime-local">`}`;',
            ].join('\n'),
            'resources/js/pages/form.tsx': [
                'const field = <Input label="Example: <input type=date>" type={("text" as const)} />;',
                'const help = <p>{`Avoid <input type="month">`}</p>;',
                'const optional = <Input type={null} />;',
                'const password = <Input type={isVisible ? "text" : "password"} />;',
            ].join('\n'),
            'resources/views/settings.blade.php': [
                '<x-form.input :type="(\'text\')" />',
                '{{ \'Example: <input type="date">\' }}',
                '@php($tip = \'Example: <input type="time">\')',
            ].join('\n'),
        }),
        [],
    );
});

test('F48 checks shared input call sites while accepting the registry forwarding expressions', () => {
    const errors = productUiErrors({
        'resources/js/components/ui/input.tsx':
            'const control = <input type={type} />;',
        'resources/js/components/ui/input-group.tsx':
            'const control = <Input {...props} />;',
        'resources/js/components/custom-input.tsx':
            'const control = <input type={type} />;',
        'resources/js/pages/form.tsx':
            'const control = <InputGroupInput type={inputType} />;',
    });

    assert.equal(errors.length, 2);
    assert.ok(errors.some((error) => error.includes('custom-input.tsx:1')));
    assert.ok(errors.some((error) => error.includes('form.tsx:1')));
});

test('F49 rejects custom tables independently of shared table usage on the same page', () => {
    const errors = productUiErrors({
        'resources/js/pages/list.tsx': `import { DataTable } from '@/components/admin/data-table';
            import { Table as LocalTable } from '../components/ui/table';
            <DataTable columns={columns} data={records} />
            <LocalTable />
            <table><tbody /></table>
            <div role="table" />`,
        'resources/views/list.blade.php': '<TABLE></TABLE>\n<x-ui.table />',
    });

    assert.equal(errors.length, 5);
    assert.ok(
        errors.some((error) =>
            error.includes('resources/js/pages/list.tsx:2 imports'),
        ),
    );
    assert.ok(
        errors.some((error) =>
            error.includes('resources/views/list.blade.php:2 renders'),
        ),
    );
    assert.ok(errors.every((error) => error.includes('F49')));
});

test('F50 rejects native select and NativeSelect outside the documented exceptions', () => {
    const errors = productUiErrors({
        'resources/js/pages/settings/profile.tsx': `import { NativeSelect } from '@/components/ui/native-select';
            <NativeSelect value={timezone} />
            <select name="locale"><option>en</option></select>`,
        'resources/js/components/ui/native-select.tsx':
            'export function NativeSelect() { return <select />; }',
        'resources/js/components/grouped-view-tabs.tsx':
            'import { NativeSelect } from "@/components/ui/native-select"; <NativeSelect />',
        'resources/js/pages/profile.test.tsx': '<select />',
    });

    assert.ok(
        errors.some(
            (error) =>
                error.includes('profile.tsx') && error.includes('NativeSelect'),
        ),
    );
    assert.ok(
        errors.some(
            (error) =>
                error.includes('profile.tsx') && error.includes('<select>'),
        ),
    );
    assert.ok(errors.every((error) => error.includes('F50')));
    assert.ok(!errors.some((error) => error.includes('native-select.tsx')));
    assert.ok(!errors.some((error) => error.includes('grouped-view-tabs')));
    assert.ok(!errors.some((error) => error.includes('profile.test.tsx')));
});

test('F51 warns about sections revealed without a chevron or aria-expanded until adopted', () => {
    const root = makeRepo({
        'resources/js/pages/sources/create.tsx': `<Collapsible>
                <CollapsibleTrigger asChild>
                    <Button variant="outline">{t('advanced')}</Button>
                </CollapsibleTrigger>
            </Collapsible>
            <button type="button" onClick={() => setShowDetails(!showDetails)}>
                {t('details')}
            </button>`,
        'resources/js/pages/sources/edit.tsx': `<CollapsibleTrigger>
                {t('advanced')}<ChevronDownIcon aria-hidden="true" />
            </CollapsibleTrigger>
            <Button aria-expanded={isOpen} onClick={() => setIsOpen((current) => !current)} />
            <Button aria-label={t('show')} onClick={() => setShowPassword(!showPassword)} />
            // <CollapsibleTrigger>{t('old')}</CollapsibleTrigger>`,
        'resources/js/components/ui/sidebar.tsx':
            '<CollapsibleTrigger>{children}</CollapsibleTrigger>',
        'resources/js/pages/sources/create.test.tsx':
            '<CollapsibleTrigger>{t("advanced")}</CollapsibleTrigger>',
    });
    /** @type {string[]} */
    const warnings = [];

    assert.deepEqual(
        findConventionViolations(
            root,
            { app: true },
            { today: '2026-12-08', warnings },
        ).filter((error) => /\bF51\b/.test(error)),
        [],
    );
    assert.deepEqual(
        warnings
            .filter((warning) => warning.includes('F51'))
            .map((warning) =>
                warning.replace(
                    /^.*?: (resources\S+) (.*?)\. Reveal.*$/,
                    '$1 $2',
                ),
            ),
        [
            'resources/js/pages/sources/create.tsx:2 renders a CollapsibleTrigger without a chevron',
            'resources/js/pages/sources/create.tsx:6 toggles a section from a button without aria-expanded',
        ],
    );
    assert.equal(
        findConventionViolations(
            root,
            { app: true, conventions: { adopted: ['F51'] } },
            { today: '2026-12-08' },
        ).filter((error) => /\bF51\b/.test(error)).length,
        2,
    );
});

test('F52 warns about new-password fields that bypass the shared PasswordInput until adopted', () => {
    const root = makeRepo({
        'resources/js/pages/auth/setup.tsx': `<Input id="password" name="password" type="password" autoComplete="new-password" />
            <PasswordInput id="password_confirmation" name="password_confirmation" autoComplete="new-password" />`,
        'resources/js/pages/settings/security.tsx': `<PasswordInput
                id="password"
                name="password"
                autoComplete="new-password"
            />
            <PasswordInput id="current_password" autoComplete="current-password" />
            <SetupField name="password" autoComplete="new-password" isNewPassword />
            <SetupField name="password_confirmation" autoComplete="new-password" />
            <SetupField
                name="password"
                autoComplete="new-password"
            />`,
        'resources/js/pages/auth/reset-password.tsx': `<PasswordInput id="password" name="password" isNewPassword />
            <PasswordInput name="password_confirmation" autoComplete="new-password" />
            <Input name="oidc_client_secret" type="password" autoComplete="new-password" />
            {/* <input name="password" autoComplete="new-password" /> */}`,
        'resources/js/components/password-input.tsx':
            '<Input autoComplete="new-password" name="password" />',
        'resources/js/pages/auth/setup.test.tsx':
            '<input name="password" autoComplete="new-password" />',
    });
    /** @type {string[]} */
    const warnings = [];

    assert.deepEqual(
        findConventionViolations(
            root,
            { app: true },
            { today: '2026-12-12', warnings },
        ).filter((error) => /\bF52\b/.test(error)),
        [],
    );
    assert.deepEqual(
        warnings
            .filter((warning) => warning.includes('F52'))
            .map((warning) =>
                warning.replace(/^.*?: (resources\S+) (.*?)\. Use.*$/, '$1 $2'),
            ),
        [
            'resources/js/pages/auth/setup.tsx:1 renders a new-password field as <Input>',
            'resources/js/pages/settings/security.tsx:1 renders a new-password <PasswordInput> without isNewPassword, so it has no strength meter or guidance',
            'resources/js/pages/settings/security.tsx:9 renders a new-password <SetupField> without isNewPassword, so it has no strength meter or guidance',
        ],
    );
    assert.equal(
        findConventionViolations(
            root,
            { app: true, conventions: { adopted: ['F52'] } },
            { today: '2026-12-12' },
        ).filter((error) => /\bF52\b/.test(error)).length,
        3,
    );
});

test('F63 warns about bulk actions built from markup and hand-built selection bars until adopted', () => {
    const root = makeRepo({
        'resources/js/pages/users.tsx': `<FilterBar
                bulkActions={
                    <>{canDelete ? <Button>{t('common.delete')}</Button> : null}</>
                }
            />`,
        'resources/js/pages/exceptions.tsx': `const bulkActions = (
                <BulkButtons ids={ids} />
            );`,
        'resources/js/pages/files.tsx':
            "<span>{t('dataTable.selectedRows', { count })}</span>",
        'resources/js/pages/groups.tsx': `const labels = new Map<string, Array<Group>>();
            // bulkActions={<Button />}
            <FilterBar
                bulkActions={[
                    { id: 'delete', label: t('common.delete'), icon: Trash2, onSelect: () => setPending('delete') },
                ]}
                emptyState={<EmptyState />}
            />`,
        'resources/js/components/admin/filter-bar.tsx':
            "<Button>{t('dataTable.selectedRows', { count })}</Button>",
        'resources/js/pages/users.test.tsx':
            '<FilterBar bulkActions={<b />} />',
        'resources/js/pages/urls.tsx':
            'const url = "a//b"; const bar = <FilterBar bulkActions={<Button />} />;',
        'app-ui.overrides.json': JSON.stringify({
            'resources/js/components/admin/filter-bar.tsx': 'Our own bar',
        }),
    });
    /** @type {string[]} */
    const warnings = [];
    const violations = (config) =>
        findConventionViolations(root, config, {
            today: '2026-12-25',
            warnings,
        }).filter((error) => /\bF63\b/.test(error));

    assert.deepEqual(violations({ app: true }), []);
    assert.deepEqual(
        warnings
            .filter((warning) => warning.includes('F63'))
            .map((warning) => /(?:resources|app-ui)\S+/.exec(warning)?.[0])
            .sort(),
        [
            'app-ui.overrides.json',
            'resources/js/pages/exceptions.tsx:1',
            'resources/js/pages/files.tsx:1',
            'resources/js/pages/urls.tsx:1',
            'resources/js/pages/users.tsx:2',
        ],
    );
    assert.equal(
        violations({ app: true, conventions: { adopted: ['F63'] } }).length,
        5,
    );
});

test('F63 allows one outlined AI control in bulkAiAction and finds hand-built bars under other labels', async () => {
    const { findSelectionBarViolations } =
        await import('../standards/scripts/check-selection-bars.mjs');
    const count = (source, file = 'resources/js/pages/list.tsx') =>
        findSelectionBarViolations(file, source).length;
    const slot = (value) => count(`<FilterBar bulkAiAction={${value}} />`);

    for (const allowed of [
        '<AskAiButton mode="toolbar" prompt={seed(rows.map((row) => ({ id: row.id })))} />',
        'canAsk ? <AskAiButton mode="toolbar" /> : null',
        '<Button type="button" variant="outline" onClick={() => copy()}><Sparkles className="size-4" />{t("copy")}</Button>',
    ]) {
        assert.equal(slot(allowed), 0, allowed);
    }

    for (const refused of [
        '<><AskAiButton /><AskAiButton /></>',
        '[<AskAiButton key="a" />, <DeleteButton key="b" />]',
        '<AskAiButton /> || <Button variant="outline"><Sparkles />Ask</Button>',
        '<Button variant="default"><Sparkles />Ask</Button>',
        '<Button><Sparkles />Ask</Button>',
        '<Button variant={style}><Sparkles />Ask</Button>',
        '<Button variant="outline"><Trash2 />Delete</Button>',
        'aiAction',
    ]) {
        assert.equal(slot(refused), 1, refused);
    }

    const bar =
        "<b>{t('files.toolbar.selectedCount', { count })}</b><X onClick={onClear} />";
    assert.equal(count(bar), 1);
    assert.equal(count('<b>{t(`dataTable.selectedRows`)}</b>'), 1);
    assert.equal(
        count(
            bar,
            'resources/js/components/admin/files/files-selection-toolbar.tsx',
        ),
        0,
    );
    // A picker that only shows its count is no selection bar.
    assert.equal(count("<b>{t('chat.selectedCount', { count })}</b>"), 0);
});

test('F50 ignores string examples, comments and custom elements that only look like select', async () => {
    const { findNativeSelectViolations } =
        await import('../standards/scripts/check-native-select.mjs');

    assert.deepEqual(
        findNativeSelectViolations(
            'resources/js/pages/docs.tsx',
            `const example = "<select name=example>";
            // Mention <NativeSelect> in a comment
            const markup = '<select-widget />';
            <Select value={timezone} />`,
        ),
        [],
    );
    assert.deepEqual(
        findNativeSelectViolations(
            'resources/js/pages/docs.tsx',
            `const value = 1; // example for <NativeSelect>
            const docs = "import { NativeSelect } from '@/components/ui/native-select'";
            return <><p>Don't show</p><select /><p>Don't show</p></>;`,
        ),
        [
            'resources/js/pages/docs.tsx:3 renders <select>. Use @qiick/select for short lists, @qiick/combobox for searchable lists, or @qiick/paginated-multi-select for multi-choice.',
        ],
    );
    assert.ok(
        findNativeSelectViolations(
            'resources/js/pages/profile.tsx',
            '<select name="locale"><option>en</option></select>',
        ).some((error) => error.includes('<select>')),
    );
});

test('product UI drift accepts shared controls and excludes examples, comments and registry internals', () => {
    assert.deepEqual(
        productUiErrors({
            'resources/js/pages/list.tsx': `import { Table } from 'lucide-react';
            // <input type="date" />
            {/* <Table><table /></Table> */}
            <Table />
            <DataTable />
            <DatePicker />
            <TimePicker />
            <input type="text" placeholder="Example: type='week'" />`,
            'resources/js/components/admin/data-table.tsx': `import { Table } from '@/components/ui/table';`,
            'resources/js/components/admin/data-table-content.tsx': `import { Table } from '@/components/ui/table';`,
            'resources/js/components/ui/table.tsx': '<table />',
            'resources/js/components/charts/chart-data-table.tsx': '<table />',
            'resources/js/pages/list.test.tsx':
                '<input type="date" /><table />',
            'resources/views/list.blade.php':
                '{{-- <input type="date"> --}}\n<!-- <table> -->',
            'public/build/demo.js': 'const markup = `<input type="date">`;',
        }),
        [],
    );
});

test('F48 and F49 require complete current divergences and reject stale ones', () => {
    const files = {
        'resources/views/list.blade.php': '<input type="date"><table></table>',
    };
    const divergence = {
        reason: 'One legacy settings view',
        decision: '#363',
        review_by: '2027-01-05',
    };
    const config = {
        app: true,
        conventions: { divergences: { F48: divergence, F49: divergence } },
    };

    assert.deepEqual(productUiErrors(files, config), []);
    assert.deepEqual(
        productUiErrors(files, { package: true, conventions: {} }),
        [],
    );
    assert.equal(
        productUiErrors({}, config).filter((error) =>
            error.includes('remove its divergence'),
        ).length,
        2,
    );

    const invalid = productUiErrors(files, {
        app: true,
        conventions: {
            divergences: {
                F48: { ...divergence, review_by: '2026-12-04' },
                F49: { reason: 'Legacy' },
            },
        },
    });
    assert.ok(invalid.some((error) => error.includes('F48 expired')));
    assert.ok(
        invalid.some((error) =>
            error.includes('F49 needs reason, decision and review_by'),
        ),
    );
});

const adopted = { package: true, conventions: { adopted: stagedIds } };
const asvsRegisterTemplate = fs.readFileSync(
    new URL('../standards/templates/asvs.md', import.meta.url),
    'utf8',
);
const evidencedAsvsRegister = asvsRegisterTemplate.replaceAll(
    /^\| (v5\.0\.0-\d+\.\d+\.\d+) +\| *\| *\| *\|$/gm,
    '| $1 | Partial | `SecurityTest.php` covers this path. | |',
);

test('F2 requires a deploy check test against real schema drift', () => {
    const diagnostic = (files) =>
        findConventionViolations(makeRepo({ ...conformingPackage, ...files }), {
            package: true,
            conventions: {},
        }).filter((error) => error.includes('conventions F2 '));

    assert.deepEqual(diagnostic({}), []);

    for (const emptyProof of [
        '<?php',
        "<?php it('marks a test', fn () => null)->group('schema-validation');",
        "<?php it('runs the command', fn () => $this->artisan('demo:check')->assertFailed())->group('schema-validation');",
    ]) {
        assert.match(
            diagnostic({ 'tests/SchemaCheckTest.php': emptyProof }).join(' '),
            /schema-validation/,
        );
    }

    const productOwnedSchema = {
        ...conformingPackage,
        'docs/reference-schema.md': '# Product-owned schema',
        'tests/SchemaCheckTest.php': '<?php',
    };
    delete productOwnedSchema[
        'database/migrations/2026_11_24_000000_create_demo_tokens_table.php'
    ];
    assert.match(
        findConventionViolations(makeRepo(productOwnedSchema), {
            package: true,
            conventions: {},
        }).join(' '),
        /schema-validation/,
    );
});

test('F34 requires a complete, evidenced ASVS Level 2 register for products', () => {
    const config = { app: true, conventions: {} };
    const root = makeRepo({});
    const registerPath = path.join(root, 'docs/asvs.md');
    const errors = () =>
        findConventionViolations(root, config).filter((error) =>
            error.startsWith('conventions F34 '),
        );
    assert.match(errors()[0], /docs\/asvs\.md is missing/);

    fs.mkdirSync(path.dirname(registerPath));
    fs.writeFileSync(registerPath, asvsRegisterTemplate);
    assert.ok(
        errors().some((error) =>
            /v5\.0\.0-1\.1\.1 needs a valid status and evidence/.test(error),
        ),
    );

    fs.writeFileSync(registerPath, evidencedAsvsRegister);
    assert.deepEqual(errors(), []);

    const gapRegister = (evidence) =>
        evidencedAsvsRegister.replace(
            '| v5.0.0-1.1.1 | Partial | `SecurityTest.php` covers this path. |',
            `| v5.0.0-1.1.1 | Gap | ${evidence} |`,
        );
    fs.writeFileSync(registerPath, gapRegister('Missing test coverage.'));
    assert.match(errors()[0], /v5\.0\.0-1\.1\.1 must link its \[asvs\] issue/);

    for (const reference of [
        '#123',
        '[Follow-up](https://github.com/qiick-io/demo-app/issues/123)',
    ]) {
        fs.writeFileSync(
            registerPath,
            gapRegister(`Missing test coverage. ${reference}`),
        );
        assert.deepEqual(errors(), []);
    }

    fs.writeFileSync(
        registerPath,
        evidencedAsvsRegister
            .replace(/^\| v5\.0\.0-1\.1\.1 .*\n/m, '')
            .replace('| v5.0.0-1.1.2 | Partial |', '| v5.0.0-1.1.2 | Covered |')
            .replace(
                '| v5.0.0-1.2.1 | Partial | `SecurityTest.php` covers this path. |',
                '| v5.0.0-1.2.1 | Gap | — |',
            )
            .replace('| v5.0.0-1.2.2 |', '| v5.0.0-1.2.1 |'),
    );

    assert.match(
        errors().join('\n'),
        /is missing 2 requirements: v5\.0\.0-1\.1\.1, v5\.0\.0-1\.2\.2/,
    );
    assert.match(
        errors().join('\n'),
        /v5\.0\.0-1\.1\.2 needs a valid status and evidence/,
    );
    assert.match(
        errors().join('\n'),
        /v5\.0\.0-1\.2\.1 needs a valid status and evidence/,
    );
    assert.match(
        errors().join('\n'),
        /v5\.0\.0-1\.2\.1 is listed more than once/,
    );
    assert.ok(
        !findConventionViolations(root, adopted).some((error) =>
            error.startsWith('conventions F34 '),
        ),
    );
});

/**
 * The convention ids a repo breaks.
 * @param {string} root
 * @param {object} [config]
 */
function brokenIds(root, config = adopted) {
    return [
        ...new Set(
            findConventionViolations(root, config, {
                today: '2026-11-24',
            }).map((error) => error.match(/^conventions:? (F\d+)/)?.[1]),
        ),
    ];
}

test('a repo without a conventions object is not checked', () => {
    const root = makeRepo({});

    assert.deepEqual(
        findConventionViolations(
            root,
            { package: true },
            { today: '2026-11-24' },
        ),
        [],
    );
});

test('a conforming package passes every check', () => {
    assert.deepEqual(
        findConventionViolations(makeRepo(conformingPackage), adopted, {
            today: '2026-11-24',
        }),
        [],
    );
});

test('each broken convention fails its own check', () => {
    /** @type {[string, Record<string, string>][]} */
    const cases = [
        ['F1', { 'config/demo.php': undefined }],
        ['F2', { 'src/Console/CheckCommand.php': '<?php' }],
        ['F3', { 'tests/DisabledTest.php': '<?php' }],
        [
            'F4',
            {
                'src/Cache.php':
                    '<?php final class Cache { private static array $entries = []; }',
            },
        ],
        [
            'F5',
            {
                'src/Events/TokenPruned.php':
                    '<?php final class TokenPruned {}',
            },
        ],
        [
            'F6',
            {
                'src/Console/ListCommand.php':
                    "<?php final class ListCommand { protected $signature = 'demo:tokens:list'; }",
            },
        ],
        [
            'F7',
            {
                'config/demo.php':
                    "<?php return ['enabled' => env('WEBHOOK_ENABLED', true)];",
            },
        ],
        [
            'F8',
            {
                'database/migrations/2026_11_24_000001_create_demo_links_table.php': `<?php
Schema::create('demo_links', function (Blueprint $table) {
    $table->foreignId('organisation_id');
    $table->timestamp('expires_at');
});`,
            },
        ],
        [
            'F9',
            {
                'src/Console/PruneTokensCommand.php': `<?php
final class PruneTokensCommand {
    protected $signature = 'demo:prune-tokens {--dry-run}';
    public function handle() { Token::query()->delete(); }
}`,
            },
        ],
        [
            'F10',
            {
                'src/Mailer.php':
                    "<?php Log::warning('Bounce', ['email' => $address, 'orgId' => $id]);",
            },
        ],
        [
            'F11',
            {
                'docs/error-codes.md':
                    '| Code | Description |\n| --- | --- |\n| `demo_exploded` | Not registered. |\n',
            },
        ],
        [
            'F14',
            {
                'src/FakeTokenStore.php': '<?php final class FakeTokenStore {}',
            },
        ],
        [
            'F12',
            {
                'docs/decisions/2026-11-24-token-lifetime.md':
                    '# Token lifetime\n',
            },
        ],
        [
            'F13',
            {
                'composer.json': JSON.stringify({
                    name: 'qiick/laravel-demo',
                    require: { 'qiick/laravel-outbound': '^0.1' },
                }),
            },
        ],
        [
            'F15',
            {
                '.github/workflows/ci.yml':
                    'jobs:\n  test:\n    steps:\n      - uses: actions/checkout@v4\n      - run: composer audit\n',
            },
        ],
        ['F24', { '.github/dependabot.yml': undefined }],
        ['F25', { 'tests/Pest.php': undefined }],
    ];

    for (const [conventionId, changes] of cases) {
        const files = { ...conformingPackage, ...changes };

        for (const [relativePath, content] of Object.entries(changes)) {
            if (content === undefined) {
                delete files[relativePath];
            }
        }

        assert.deepEqual(
            brokenIds(makeRepo(files)),
            [conventionId],
            conventionId,
        );
    }
});

test('a deleting command without --dry-run breaks F6', () => {
    const root = makeRepo({
        ...conformingPackage,
        'src/Console/PurgeCommand.php':
            "<?php final class PurgeCommand { protected $signature = 'demo:purge-cache'; public function handle() { Cache::flush(); } }",
    });
    const errors = findConventionViolations(root, adopted, {
        today: '2026-11-24',
    });

    assert.ok(
        errors.some((error) =>
            /F6.*deletes data without a `--dry-run`/.test(error),
        ),
    );
});

test('apps are checked under app/, with their schedule in routes/console.php', () => {
    const root = makeRepo(
        {
            'app/Console/Commands/PruneReportsCommand.php': `<?php
final class PruneReportsCommand {
    protected $signature = 'excubia:prune-reports {--dry-run}';
    public function handle() { Report::query()->limit(1000)->delete(); }
}`,
            'routes/console.php':
                "<?php Schedule::command('excubia:prune-reports')->daily(); Schedule::command('excubia:check')->daily()->onOneServer();",
            'app/Console/Commands/InstallCommand.php':
                "<?php final class InstallCommand { protected $signature = 'excubia:install {--force}'; }",
            'app/Console/Commands/UpgradeCommand.php':
                clearFirstUpgradeCommandSource,
            'app/Services/Upgrade/ConfigurationCache.php':
                '<?php class ConfigurationCache {}',
            'app/Services/Upgrade/UpgradeCacheWorkflow.php':
                '<?php class UpgradeCacheWorkflow {}',
            'app/Traits/EnsuresFreshConfigurationForUpgradeTrait.php':
                clearFirstTraitSource,
            'docs/beta-readiness.md': '# Beta readiness\n',
            '.env.example': 'DB_CONNECTION=sqlite\n',
            'phpunit.xml': '<env name="DB_DATABASE" value=":memory:"/>',
            'SECURITY.md': conformingPackage['SECURITY.md'],
            '.github/workflows/release.yml':
                conformingPackage['.github/workflows/release.yml'],
            'docs/runbooks/secrets.md': '# Secrets\n\n## After a leak\n',
            'docs/runbooks/backup.md':
                '# Backup\n\n## What is backed up\n\n## Restore\n\n## Restore drills\n',
            '.github/workflows/ci.yml':
                conformingPackage['.github/workflows/ci.yml'],
            '.github/dependabot.yml':
                conformingPackage['.github/dependabot.yml'],
            'tests/Pest.php': conformingPackage['tests/Pest.php'],
            'composer.lock': '{}',
            'app/Providers/AppServiceProvider.php': `<?php
final class AppServiceProvider {
    public function boot(): void {
        Model::shouldBeStrict(! app()->isProduction());
        DB::prohibitDestructiveCommands(app()->isProduction());
        URL::forceHttps(app()->isProduction());
        Date::use(CarbonImmutable::class);
        Password::defaults(fn () => Password::min(12));
    }
}`,
            'excubia.json': '{ "checks": {} }',
            'composer.json': JSON.stringify({
                name: 'qiick/excubia-app',
                require: { 'qiick/excubia-core': '^1.0' },
            }),
            'routes/health.php':
                "<?php Route::get('health/live', LiveController::class); Route::get('health/ready', ReadyController::class);",
            'docs/privacy.md':
                '# Privacy\n\n## Personal data\n\n## Processors and outbound destinations\n\n## Export and erasure\n\n## Telemetry\n',
            'docs/runbooks/deploy.md': '# Deploy\n\n## Rollback\n',
            'docs/runbooks/incident.md':
                '# Incident\n\n## First steps\n\n## After the incident\n',
            'docs/asvs.md': evidencedAsvsRegister,
            'docs/security-traceability.md': evidencedTraceabilityPage,
            ...sharedRepoFiles,
        },
        'qiick/excubia-app',
    );

    assert.deepEqual(brokenIds(root, { app: true, conventions: {} }), ['F9']);
});

test('a divergence skips its check, and fails when stale, expired or incomplete', () => {
    const root = makeRepo({
        ...conformingPackage,
        'src/Events/TokenPruned.php': '<?php final class TokenPruned {}',
    });
    const divergence = {
        reason: 'Design names until 2.0',
        decision: 'decisions/example-convention',
        review_by: '2027-05-01',
    };
    const withDivergence = (value) => ({
        package: true,
        conventions: { divergences: { F5: value } },
    });

    assert.deepEqual(brokenIds(root, withDivergence(divergence)), []);
    assert.deepEqual(
        brokenIds(
            root,
            withDivergence({ ...divergence, review_by: '2026-01-01' }),
        ),
        [undefined],
    );
    assert.deepEqual(
        brokenIds(root, withDivergence({ reason: 'No decision' })),
        [undefined],
    );
    assert.match(
        findConventionViolations(
            makeRepo(conformingPackage),
            withDivergence(divergence),
            { today: '2026-11-24' },
        ).join('\n'),
        /F5 .* passes; remove its divergence/,
    );
});

test('generated index names are computed from literal table names', () => {
    assert.deepEqual(
        generatedIndexNames(`Schema::create('links', function ($table) {
    $table->uuid('public_id')->unique();
    $table->index(['organisation_id', 'created_at']);
    $table->unique(['a', 'b'], 'links_pair_unique');
});`),
        ['links_public_id_unique', 'links_organisation_id_created_at_index'],
    );
});

test('the fleet error code registry has one entry per code', () => {
    const registry = readErrorCodeRegistry();

    assert.deepEqual(findErrorCodeRegistryErrors(registry), []);
    assert.deepEqual(
        findErrorCodeRegistryErrors({
            sharedOwners: [],
            codes: [
                { code: 'gone', owner: 'a', description: 'One.' },
                { code: 'gone', owner: 'b', description: 'Two.' },
                {
                    code: 'Bad-Code',
                    owner: 'b',
                    description: 'Three.',
                    replacedBy: 'missing',
                },
            ],
        }).length,
        3,
    );
});

test('a repo passes F11 once it stops listing its replaced error code', () => {
    const registry = {
        sharedOwners: ['shared'],
        codes: [
            { code: 'http_error', owner: 'shared', description: 'One.' },
            {
                code: 'bad_request',
                owner: 'laravel-demo',
                description: 'Two.',
                replacedBy: 'http_error',
            },
        ],
    };
    const errorsFor = (code) =>
        findErrorCodeViolations(
            {
                root: makeRepo({
                    'docs/error-codes.md': `| \`${code}\` | x |\n`,
                }),
                repoName: 'laravel-demo',
            },
            registry,
        );

    assert.deepEqual(errorsFor('http_error'), []);
    assert.match(errorsFor('bad_request').join('\n'), /emit `http_error`/);
});

/** Clear-first upgrade command body that satisfies the F35 wiring check. */
const clearFirstUpgradeCommandSource = `<?php
use App\\Traits\\EnsuresFreshConfigurationForUpgradeTrait;
final class UpgradeCommand {
    use EnsuresFreshConfigurationForUpgradeTrait;
    protected $signature = 'excubia:upgrade {--force} {--no-migrate}';
    public function handle() {
        if (($exitCode = $this->beginUpgradeWithFreshConfiguration()) !== null) {
            return $exitCode;
        }
        $this->call('migrate');
        $this->call('optimize:clear');
        $this->call('queue:restart');
        return self::SUCCESS;
    }
}`;

/** Minimal trait body that satisfies the F35 shape checks. */
const clearFirstTraitSource = `<?php
trait EnsuresFreshConfigurationForUpgradeTrait {
    protected function beginUpgradeWithFreshConfiguration(): ?int {
        $target = UpgradeCacheWorkflow::targetEnvironment($cli, UpgradeCacheWorkflow::processAppEnvironment());
        if (UpgradeCacheWorkflow::environmentDisagrees($target, $cached)) {
            $this->warn('disagreement');
        }
        if ($this->laravel->configurationIsCached() && UpgradeCacheWorkflow::isCacheWorker()) {
            return self::FAILURE;
        }
        return $this->assertReadyToMigrateWithoutConfigurationCache($path);
    }
    protected function runChildArtisanStep(string $stepName, array $command): int {
        $this->info('Running '.$stepName);
        $this->line($stepName.' exited 0.');
        return 0;
    }
}`;

const clearFirstProductBase = {
    'docs/beta-readiness.md': '# Beta\n',
    '.env.example': 'DB_CONNECTION=sqlite\n',
    'phpunit.xml':
        '<phpunit><php><env name="DB_DATABASE" value=":memory:"/></php></phpunit>',
    'app/Services/Upgrade/ConfigurationCache.php':
        '<?php class ConfigurationCache {}',
    'app/Services/Upgrade/UpgradeCacheWorkflow.php':
        '<?php class UpgradeCacheWorkflow {}',
    'app/Traits/EnsuresFreshConfigurationForUpgradeTrait.php':
        clearFirstTraitSource,
    'app/Console/Commands/InstallCommand.php':
        "<?php final class InstallCommand { protected $signature = 'excubia:install'; }",
};

test('F18 checks the product structure without the clear-first upgrade rules', () => {
    const root = makeRepo(
        {
            '.env.example':
                'DB_CONNECTION=mysql\nDB_DATABASE=excubia_app_beta3\n',
            'phpunit.xml': '<phpunit />',
        },
        'qiick/excubia-app',
    );
    const errors = findConventionViolations(
        root,
        { app: true, conventions: {} },
        { today: '2026-11-24' },
    ).join('\n');

    assert.match(errors, /docs\/beta-readiness\.md is missing/);
    assert.match(errors, /no `excubia:install` command/);
    assert.match(errors, /`excubia_app`, the app's one database/);
    assert.match(errors, /phpunit\.xml does not pin DB_DATABASE/);
    assert.match(errors, /conventions F35 .*ConfigurationCache/);
    assert.doesNotMatch(errors, /conventions F18 .*ConfigurationCache/);
});

test('F35 accepts a clear-first upgrade wired in handle()', () => {
    const root = makeRepo(
        {
            ...clearFirstProductBase,
            'app/Console/Commands/UpgradeCommand.php':
                clearFirstUpgradeCommandSource,
        },
        'qiick/excubia-app',
    );
    const f35Errors = findConventionViolations(
        root,
        { app: true, conventions: {} },
        { today: '2026-11-24' },
    ).filter((error) => error.startsWith('conventions F35 '));

    assert.deepEqual(f35Errors, []);
});

test('F35 rejects recovery calls parked outside handle()', () => {
    const root = makeRepo(
        {
            ...clearFirstProductBase,
            'app/Console/Commands/UpgradeCommand.php': `<?php
use App\\Traits\\EnsuresFreshConfigurationForUpgradeTrait;
final class UpgradeCommand {
    use EnsuresFreshConfigurationForUpgradeTrait;
    protected $signature = 'excubia:upgrade';
    public function handle() {
        $this->call('migrate');
    }
    protected function unusedRecoveryPath(): int {
        if (($exitCode = $this->beginUpgradeWithFreshConfiguration()) !== null) {
            return $exitCode;
        }
        $this->call('queue:restart');
        return self::SUCCESS;
    }
}`,
        },
        'qiick/excubia-app',
    );
    const errors = findConventionViolations(
        root,
        { app: true, conventions: {} },
        { today: '2026-11-24' },
    ).join('\n');

    assert.match(errors, /beginUpgradeWithFreshConfiguration/);
    assert.match(errors, /queue:restart/);
});

test('F35 rejects an imported trait without class composition', () => {
    const root = makeRepo(
        {
            ...clearFirstProductBase,
            'app/Console/Commands/UpgradeCommand.php': `<?php
use App\\Traits\\EnsuresFreshConfigurationForUpgradeTrait;
final class UpgradeCommand {
    protected $signature = 'excubia:upgrade';
    public function handle() {
        if (($exitCode = $this->beginUpgradeWithFreshConfiguration()) !== null) {
            return $exitCode;
        }
        $this->call('queue:restart');
    }
}`,
        },
        'qiick/excubia-app',
    );
    const errors = findConventionViolations(
        root,
        { app: true, conventions: {} },
        { today: '2026-11-24' },
    ).join('\n');

    assert.match(errors, /does not compose it inside the class/);
});

test('F35 rejects ChildOutputSanitizer (never relay child output)', () => {
    const root = makeRepo(
        {
            ...clearFirstProductBase,
            'app/Services/Upgrade/ChildOutputSanitizer.php':
                '<?php class ChildOutputSanitizer {}',
            'app/Console/Commands/UpgradeCommand.php':
                clearFirstUpgradeCommandSource,
        },
        'qiick/excubia-app',
    );
    const errors = findConventionViolations(
        root,
        { app: true, conventions: {} },
        { today: '2026-11-24' },
    ).join('\n');

    assert.match(errors, /ChildOutputSanitizer must not be used/);
});

test('F35 rejects migrate before the guard', () => {
    const root = makeRepo(
        {
            ...clearFirstProductBase,
            'app/Console/Commands/UpgradeCommand.php': `<?php
use App\\Traits\\EnsuresFreshConfigurationForUpgradeTrait;
final class UpgradeCommand {
    use EnsuresFreshConfigurationForUpgradeTrait;
    protected $signature = 'excubia:upgrade';
    public function handle() {
        $this->call('migrate');
        $this->beginUpgradeWithFreshConfiguration();
        $this->call('queue:restart');
    }
}`,
        },
        'qiick/excubia-app',
    );
    const errors = findConventionViolations(
        root,
        { app: true, conventions: {} },
        { today: '2026-11-24' },
    ).join('\n');

    assert.match(errors, /migrate before beginUpgradeWithFreshConfiguration/);
    assert.match(errors, /return the beginUpgradeWithFreshConfiguration/);
});

test('F35 rejects config:cache inside upgrade', () => {
    const root = makeRepo(
        {
            ...clearFirstProductBase,
            'app/Console/Commands/UpgradeCommand.php': `<?php
use App\\Traits\\EnsuresFreshConfigurationForUpgradeTrait;
final class UpgradeCommand {
    use EnsuresFreshConfigurationForUpgradeTrait;
    protected $signature = 'excubia:upgrade';
    public function handle() {
        if (($exitCode = $this->beginUpgradeWithFreshConfiguration()) !== null) {
            return $exitCode;
        }
        $this->call('config:cache');
        $this->call('queue:restart');
    }
}`,
        },
        'qiick/excubia-app',
    );
    const errors = findConventionViolations(
        root,
        { app: true, conventions: {} },
        { today: '2026-11-24' },
    ).join('\n');

    assert.match(errors, /must not call config:cache/);
});

test('F35 rejects finishUpgradeConfigurationCache and in-process optimize', () => {
    const root = makeRepo(
        {
            ...clearFirstProductBase,
            'app/Console/Commands/UpgradeCommand.php': `<?php
use App\\Traits\\EnsuresFreshConfigurationForUpgradeTrait;
final class UpgradeCommand {
    use EnsuresFreshConfigurationForUpgradeTrait;
    protected $signature = 'excubia:upgrade';
    public function handle() {
        if (($exitCode = $this->beginUpgradeWithFreshConfiguration()) !== null) {
            return $exitCode;
        }
        $this->call('optimize');
        $this->finishUpgradeConfigurationCache();
        $this->call('queue:restart');
    }
}`,
        },
        'qiick/excubia-app',
    );
    const errors = findConventionViolations(
        root,
        { app: true, conventions: {} },
        { today: '2026-11-24' },
    ).join('\n');

    assert.match(errors, /must not call in-process optimize|leave caching/);
    assert.match(errors, /finishUpgradeConfigurationCache/);
});

test('F35 rejects success path that skips queue:restart', () => {
    const root = makeRepo(
        {
            ...clearFirstProductBase,
            'app/Console/Commands/UpgradeCommand.php': `<?php
use App\\Traits\\EnsuresFreshConfigurationForUpgradeTrait;
final class UpgradeCommand {
    use EnsuresFreshConfigurationForUpgradeTrait;
    protected $signature = 'excubia:upgrade';
    public function handle() {
        if (($exitCode = $this->beginUpgradeWithFreshConfiguration()) !== null) {
            return $exitCode;
        }
        return self::SUCCESS;
    }
}`,
        },
        'qiick/excubia-app',
    );
    const errors = findConventionViolations(
        root,
        { app: true, conventions: {} },
        { today: '2026-11-24' },
    ).join('\n');

    assert.match(errors, /queue:restart/);
});

test('F35 divergence does not skip other F18 violations', () => {
    const root = makeRepo(
        {
            '.env.example': 'DB_CONNECTION=sqlite\n',
            'phpunit.xml':
                '<phpunit><php><env name="DB_DATABASE" value=":memory:"/></php></phpunit>',
            'app/Console/Commands/InstallCommand.php':
                "<?php final class InstallCommand { protected $signature = 'excubia:install'; }",
            'app/Console/Commands/UpgradeCommand.php':
                "<?php final class UpgradeCommand { protected $signature = 'excubia:upgrade'; }",
        },
        'qiick/excubia-app',
    );
    const errors = findConventionViolations(
        root,
        {
            app: true,
            conventions: {
                divergences: {
                    F35: {
                        reason: 'No config:cache in deploy yet',
                        decision:
                            'docs/decisions/2026-11-29-no-config-cache.md',
                        review_by: '2027-01-01',
                    },
                },
            },
        },
        { today: '2026-11-24' },
    ).join('\n');

    assert.doesNotMatch(errors, /conventions F35 /);
    assert.match(
        errors,
        /conventions F18 .*docs\/beta-readiness\.md is missing/,
    );
});

test('F35 flags an upgrade that ignores the clear-first workflow', () => {
    const root = makeRepo(
        {
            ...clearFirstProductBase,
            'app/Console/Commands/UpgradeCommand.php':
                "<?php final class UpgradeCommand { protected $signature = 'excubia:upgrade'; public function handle() { $this->call('migrate'); } }",
        },
        'qiick/excubia-app',
    );
    const errors = findConventionViolations(
        root,
        { app: true, conventions: {} },
        { today: '2026-11-24' },
    ).join('\n');

    assert.match(
        errors,
        /must compose EnsuresFreshConfigurationForUpgradeTrait/,
    );
});

test('F13 lets a pre-release depend on a pre-release, never a stable release', () => {
    const repoWith = (version, constraint) =>
        makeRepo({
            ...conformingPackage,
            'CHANGELOG.md': `## [Unreleased]\n\n## [${version}] - 2026-11-24\n\n[${version}]: https://example.test/compare\n`,
            'UPGRADING.md': `## ${version}\n`,
            'composer.json': JSON.stringify({
                name: 'qiick/laravel-demo',
                require: { 'qiick/laravel-oidc': constraint },
            }),
        });

    assert.deepEqual(brokenIds(repoWith('1.0.0-beta.2', '^1.0@beta')), []);
    assert.deepEqual(brokenIds(repoWith('1.5.1', '^1.0@beta')), ['F13']);
    assert.deepEqual(brokenIds(repoWith('0.4.0', '^0.1')), []);
});

test('F19 needs a security policy that sends reporters to private reporting', () => {
    const withoutPolicy = { ...conformingPackage };

    delete withoutPolicy['SECURITY.md'];
    assert.deepEqual(brokenIds(makeRepo(withoutPolicy)), ['F19']);
    assert.deepEqual(
        brokenIds(
            makeRepo({
                ...withoutPolicy,
                '.github/SECURITY.md':
                    '# Security\n\n## Supported versions\n\n| 1.x | Yes | 2031-11-24 |\n\n## Reporting a vulnerability\n\nOpen an issue.\n\n## Security updates\n\nWith a CVE.\n',
            }),
        ),
        ['F19'],
    );
});

test('F23 needs the signed tag check on tag pushes', () => {
    const withoutSignedTag = { ...conformingPackage };

    delete withoutSignedTag['.github/workflows/release.yml'];
    assert.deepEqual(brokenIds(makeRepo(withoutSignedTag)), ['F23']);
});

test('F20 and F22: the secrets and backup runbooks of a product', () => {
    const product = {
        '.env.example':
            'APP_KEY=\nDB_PASSWORD=\nAWS_ACCESS_KEY_ID=\nMAIL_FROM_ADDRESS=hello@example.com\n',
        'CHANGELOG.md': '# Changelog\n\n## [1.0.0] - 2026-06-01\n',
        'docs/runbooks/secrets.md':
            '# Secrets\n\n| `APP_KEY` | … |\n| `DB_PASSWORD` | … |\n',
        'docs/runbooks/backup.md':
            '# Backup\n\n## What is backed up\n\n## Restore\n\n## Restore drills\n\n| Date | Version | Result | Time to restore |\n| ---- | ------- | ------ | --------------- |\n| 2026-06-01 | 1.0.0 | ok | 20 min |\n| 2026-09-15 | 1.2.0 | ok | 15 min |\n',
    };
    const errorsOn = (today, files = product) =>
        findConventionViolations(
            makeRepo(files, 'qiick/demo-app'),
            { app: true, conventions: {} },
            { today },
        )
            .filter((error) => /conventions F2[02] /.test(error))
            .join('\n');

    const errors = errorsOn('2026-11-24');

    assert.match(errors, /does not list AWS_ACCESS_KEY_ID/);
    assert.doesNotMatch(errors, /MAIL_FROM_ADDRESS|DB_PASSWORD/);
    assert.match(errors, /no "After a leak" section/);
    assert.doesNotMatch(errors, /F22/);
    assert.match(
        errorsOn('2026-12-31'),
        /newest restore drill \(2026-09-15\) is more than 92 days old/,
    );
    assert.doesNotMatch(
        errorsOn('2026-12-31', {
            ...product,
            'CHANGELOG.md': '# Changelog\n\n## [1.0.0-beta.2] - 2026-06-01\n',
        }),
        /F22/,
    );
});

test('F21 accepts a contract only after the release that stopped using the column', () => {
    const migration = (upBody) => ({
        path: 'database/migrations/2027_01_01_000000_drop_legacy.php',
        text: `<?php\nreturn new class {\n    public function up(): void\n    {\n${upBody}\n    }\n    public function down(): void\n    {\n        Schema::dropIfExists('legacy');\n    }\n};\n`,
    });
    const errorsFor = (upBody) =>
        findExpandContractViolations(
            [migration(upBody)],
            ['v1.0.0', 'v1.1.0-beta.1', 'v1.1.0'],
            'v1.1.0',
        );

    assert.deepEqual(
        errorsFor(
            "        Schema::create('demo', fn ($table) => $table->id());",
        ),
        [],
    );
    assert.equal(
        errorsFor("        Schema::dropIfExists('legacy');").length,
        1,
    );
    assert.equal(
        errorsFor("        // Schema::drop('legacy') in 2.0\n").length,
        0,
    );
    assert.deepEqual(
        errorsFor(
            "        // contract: legacy unused since v1.0.0\n        Schema::drop('legacy');",
        ),
        [],
    );
    assert.match(
        errorsFor(
            "        // contract: legacy unused since v1.2.0\n        Schema::drop('legacy');",
        ).join(''),
        /names v1\.2\.0, which is not a released tag up to v1\.1\.0/,
    );
    assert.deepEqual(
        errorsFor(
            "        // expand-safe: widens name to 255 characters\n        Schema::table('users', fn ($table) => $table->string('name', 255)->change());",
        ),
        [],
    );
});

test('F24-F30: what a product without them is told to fix', () => {
    const root = makeRepo(
        {
            'package.json': '{}',
            'routes/api.php':
                "<?php Route::get('projects', ProjectController::class);",
            '.github/workflows/release.yml':
                'jobs:\n  image:\n    steps:\n      - uses: docker/build-push-action@0000000000000000000000000000000000000000 # v6\n        with:\n          push: true\n',
        },
        'qiick/demo-app',
    );
    const errors = findConventionViolations(
        root,
        { app: true, uiPreset: 'Teal', conventions: {} },
        { today: '2026-11-25' },
    )
        .filter((error) => /^conventions F(?:2[4-9]|30) /.test(error))
        .join('\n');

    for (const expected of [
        /F24 .*no workflow runs `composer audit`/,
        /F24 .*`npm audit/,
        /F24 .*dependabot\.yml is missing/,
        /F24 .*composer\.lock is not committed/,
        /F24 .*without `actions\/attest-build-provenance`/,
        /F25 .*never calls URL::forceHttps/,
        /F25 .*Process::preventStrayProcesses\(\)/,
        /F26 .*does not require qiick\/excubia-core/,
        /F26 .*no route serves \/health\/ready/,
        /F27 .*resources\/openapi/,
        /F27 .*no `v<N>` prefix/,
        /F28 .*ui-quality\.yml/,
        /F28 .*tests\/Browser/,
        /F29 .*docs\/privacy\.md is missing/,
        /F30 .*docs\/runbooks\/deploy\.md is missing/,
    ]) {
        assert.match(errors, expected);
    }
});

test('F8 asks a package with foreign keys for a test of their indexes', () => {
    const withForeignKey = {
        ...conformingPackage,
        'database/migrations/2026_11_25_000000_create_demo_grants_table.php':
            "<?php\nSchema::create('demo_grants', function (Blueprint $table) {\n    $table->id();\n    $table->foreignId('demo_token_id')->index()->constrained('demo_tokens');\n});",
    };

    assert.match(
        findConventionViolations(makeRepo(withForeignKey), adopted, {
            today: '2026-11-25',
        }).join('\n'),
        /F8 .*no test calls SchemaInspector::foreignKeysWithoutIndex\(\)/,
    );
    assert.deepEqual(
        brokenIds(
            makeRepo({
                ...withForeignKey,
                'tests/Feature/ForeignKeyIndexTest.php':
                    '<?php it("indexes", fn () => expect((new SchemaInspector())->foreignKeysWithoutIndex())->toBe([]));',
            }),
        ),
        [],
    );
});

/** The F36–F45 findings of a repo, one string. */
function laterConventionErrors(root, config) {
    return findConventionViolations(root, config, { today: '2026-11-29' })
        .filter((error) => /^conventions F(?:3[6-9]|4\d) /.test(error))
        .join('\n');
}

test('F36-F45: what a stable product without them is told to fix', () => {
    const root = makeRepo(
        {
            'CHANGELOG.md': '# Changelog\n\n## [1.0.0] - 2026-11-01\n',
            'SECURITY.md': conformingPackage['SECURITY.md'].replace(
                /2031-11-24|## Security updates\n\nEvery advisory carries a CVE ID\.\n/g,
                '',
            ),
            '.github/workflows/release-sbom.yml': conformingPackage[
                '.github/workflows/release-sbom.yml'
            ].replace('      id-token: write\n', ''),
            'CODE_OF_CONDUCT.md': '# Code of conduct\n\nBe kind.\n',
            'docs/privacy.md': '# Privacy\n',
            'docs/security-traceability.md': traceabilityTemplate
                .replace(/^\| API1:2023 +\|/m, '| API2:2023 |')
                .replace(/^(\| CWE-79 +\|[^|]*\|) Gap /m, '$1 Done '),
            'resources/openapi/demo-v1.yaml': 'openapi: 3.0.3\n',
            'app/Ai/SummaryAgent.php': '<?php final class SummaryAgent {}',
        },
        'qiick/demo-app',
    );
    const errors = laterConventionErrors(root, {
        app: true,
        conventions: { adopted: stagedIds },
    });

    for (const expected of [
        /F36 .*must grant `id-token: write`/,
        /F37 .*no "Records of processing" section/,
        /F37 .*no "Privacy by default" section/,
        /F38 .*"1\.x" has no valid end date/,
        /F38 .*no "Security updates" section/,
        /F39 .*demo-v1\.yaml does not declare `openapi: 3\.1\.x`/,
        /F40 .*accessibility-statement\.md is missing/,
        /F40 .*ai-transparency\.md is missing/,
        /F41 .*CVE ID/,
        /F42 .*API1:2023 is listed 0 times/,
        /F42 .*API2:2023 is listed 2 times/,
        /F42 .*CWE-79 has status "Done"/,
        /F42 .*CWE-89 is a Gap without an issue or a private advisory/,
        /F43 .*GOVERNANCE\.md is missing/,
        /F43 .*not the Contributor Covenant 2\.1/,
        /F44 .*REUSE\.toml is missing/,
        /F44 .*reuse\.yml/,
        /F45 .*docs\/README\.md is missing/,
    ]) {
        assert.match(errors, expected);
    }
});

test('F37, F38 and F40 wait for the first stable release', () => {
    const root = makeRepo(
        {
            'CHANGELOG.md': '# Changelog\n\n## [0.9.0-beta.1] - 2026-11-01\n',
            'SECURITY.md': '# Security policy\n',
        },
        'qiick/demo-app',
    );

    assert.doesNotMatch(
        laterConventionErrors(root, {
            app: true,
            conventions: { adopted: stagedIds },
        }),
        /F3[78] |F40 /,
    );
});

test('F37 asks a stable package for an exporter next to each eraser', () => {
    const root = makeRepo({
        ...conformingPackage,
        'src/Erasure/DemoEraser.php': '<?php final class DemoEraser {}',
    });

    assert.match(
        laterConventionErrors(root, adopted),
        /F37 .*src\/Erasure\/DemoEraser\.php has no src\/Export\/DemoExporter\.php/,
    );
    const withExporter = {
        ...conformingPackage,
        'src/Erasure/DemoEraser.php': '<?php final class DemoEraser {}',
        'src/Export/DemoExporter.php': '<?php final class DemoExporter {}',
    };

    assert.match(
        laterConventionErrors(makeRepo(withExporter), adopted),
        /F37 .*DemoExporter\.php has no test that runs it next to DemoEraser/,
    );
    assert.deepEqual(
        brokenIds(
            makeRepo({
                ...withExporter,
                'tests/Export/DemoExporterTest.php':
                    "<?php it('returns the eraser stores', fn () => [DemoExporter::class, DemoEraser::class]);",
            }),
        ),
        [],
    );
});

test('F36 needs a release-sbom caller', () => {
    const withoutCaller = { ...conformingPackage };

    delete withoutCaller['.github/workflows/release-sbom.yml'];
    assert.deepEqual(brokenIds(makeRepo(withoutCaller)), ['F36']);
});

/** A release-sbom caller workflow with the given trigger and permission blocks. */
function releaseSbomCaller({
    trigger,
    workflowPermissions = '',
    jobPermissions = '',
    sibling = '',
}) {
    return `on:\n${trigger}\n${workflowPermissions}jobs:\n${sibling}  release-sbom:\n    uses: qiick-io/app-ui/.github/workflows/release-sbom.yml@11bd71901bbe5b1630ceea73d27597364c9af683 # v0.16.0\n${jobPermissions}`;
}

test('F36 reads the exact caller job, its trigger and its effective permissions', () => {
    const published = '  release:\n    types: [published]\n';
    const allWrites =
        '    permissions:\n      contents: write\n      id-token: write\n      attestations: write\n';
    const errorsFor = (workflow) =>
        laterConventionErrors(
            makeRepo({
                ...conformingPackage,
                '.github/workflows/release-sbom.yml': workflow,
            }),
            adopted,
        );

    assert.equal(
        errorsFor(
            releaseSbomCaller({
                trigger: published,
                jobPermissions: allWrites,
            }),
        ),
        '',
    );
    // Inherited from the workflow, written once at the top.
    assert.equal(
        errorsFor(
            releaseSbomCaller({
                trigger: published,
                workflowPermissions:
                    'permissions:\n  contents: write\n  id-token: write\n  attestations: write\n',
            }),
        ),
        '',
    );

    // The reviewer's case: a manual trigger, contents read, the writes on a sibling job.
    const broken = errorsFor(
        releaseSbomCaller({
            trigger: '  workflow_dispatch:\n',
            jobPermissions: '    permissions:\n      contents: read\n',
            sibling: `  other:\n    runs-on: ubuntu-latest\n${allWrites}    steps: []\n`,
        }),
    );

    assert.match(
        broken,
        /F36 .*does not run on `release: types: \[published\]`/,
    );
    assert.match(
        broken,
        /F36 .*must grant `contents: write`, `id-token: write`, `attestations: write`/,
    );
    // An explicit empty mapping grants nothing, even under a workflow-level grant.
    assert.match(
        errorsFor(
            releaseSbomCaller({
                trigger: published,
                workflowPermissions: 'permissions: write-all\n',
                jobPermissions: '    permissions: {}\n',
            }),
        ),
        /F36 .*must grant `contents: write`, `id-token: write`, `attestations: write`/,
    );
    assert.equal(
        errorsFor(
            releaseSbomCaller({
                trigger: published,
                jobPermissions:
                    '    permissions: { contents: write, id-token: write, attestations: write }\n',
            }),
        ),
        '',
    );
    assert.equal(
        errorsFor(
            releaseSbomCaller({
                trigger: published,
                jobPermissions: allWrites,
            }).replaceAll('\n', '\r\n'),
        ),
        '',
    );
    // A job override replaces the workflow's grant.
    assert.match(
        errorsFor(
            releaseSbomCaller({
                trigger: published,
                workflowPermissions: 'permissions: write-all\n',
                jobPermissions: '    permissions:\n      contents: write\n',
            }),
        ),
        /F36 .*must grant `id-token: write`, `attestations: write`/,
    );
});

test('the staged conventions warn until adopted or until 2027-03-01', () => {
    const withoutGovernance = { ...conformingPackage };

    delete withoutGovernance['GOVERNANCE.md'];
    const root = makeRepo(withoutGovernance);
    /** @type {string[]} */
    const warnings = [];
    const notAdopted = { package: true, conventions: {} };

    assert.deepEqual(
        findConventionViolations(root, notAdopted, {
            today: '2026-12-01',
            warnings,
        }),
        [],
    );
    assert.match(warnings.join('\n'), /F43 .*GOVERNANCE\.md is missing/);
    assert.match(
        findConventionViolations(root, notAdopted, {
            today: '2027-03-01',
        }).join('\n'),
        /F43 /,
    );
    assert.match(
        findConventionViolations(
            root,
            { package: true, conventions: { adopted: ['F43'] } },
            { today: '2026-12-01' },
        ).join('\n'),
        /F43 /,
    );
    assert.match(
        findConventionViolations(
            root,
            { package: true, conventions: { adopted: ['F5'] } },
            { today: '2026-12-01' },
        ).join('\n'),
        /adopted lists F5, which is not a staged convention/,
    );
});

test('F57 accepts the GOVERNANCE template and equivalent wording', () => {
    const template = fs.readFileSync(
        new URL('../standards/templates/GOVERNANCE.md', import.meta.url),
        'utf8',
    );

    assert.deepEqual(
        findCraClassificationViolations(
            makeRepo({
                'GOVERNANCE.md': template,
            }),
        ),
        [],
    );
    assert.deepEqual(
        findCraClassificationViolations(
            makeRepo({
                'GOVERNANCE.md': `# Governance

   ## Regulatory role ##

### Current classification

#### Distribution

The project is published outside commercial activity in the Union.

### Reporting owner

<!-- This example does not count as a field value: TBD. -->

The security lead reports if manufacturer duties apply.

### Revisit triggers

Revisit on monetisation or formation of a company.
`,
            }),
        ),
        [],
    );
});

test('F57 rejects placeholders, commented headings and incomplete sections', () => {
    assert.match(
        findCraClassificationViolations(
            makeRepo({
                'GOVERNANCE.md':
                    '# Governance\n\n## Regulatory role\n\n<!-- placeholder -->\n',
            }),
        ).join('\n'),
        /no content/,
    );
    assert.match(
        findCraClassificationViolations(
            makeRepo({
                'GOVERNANCE.md':
                    '# Governance\n\n<!-- ## Regulatory role\n\nNatural person. Art. 14 maintainer. Revisit on monetization. -->\n',
            }),
        ).join('\n'),
        /no "Regulatory role" section/,
    );
    assert.match(
        findCraClassificationViolations(
            makeRepo({
                'GOVERNANCE.md':
                    '# Governance\n\n## Regulatory role\n\nCRA: natural person. Art. 14: TBD. Revisit: TBD.\n',
            }),
        ).join('\n'),
        /placeholder/,
    );
    assert.match(
        findCraClassificationViolations(
            makeRepo({
                'GOVERNANCE.md':
                    '# Governance\n\n## Decisions\n\nPull requests.\n',
            }),
        ).join('\n'),
        /no "Regulatory role" section/,
    );
    assert.match(
        findCraClassificationViolations(
            makeRepo({
                'GOVERNANCE.md':
                    '# Governance\n\n## Regulatory role\n\nSomething without the required fields.\n',
            }),
        ).join('\n'),
        /Current classification/,
    );
    assert.match(
        findCraClassificationViolations(makeRepo({})).join('\n'),
        /GOVERNANCE\.md is missing/,
    );
});

test('F57 allows ellipses in prose but requires text in each field', () => {
    const regulatoryRole = conformingPackage['GOVERNANCE.md'];
    const reportingOwner =
        'The maintainer reports under Article 14 if manufacturer scope applies later.';

    assert.deepEqual(
        findCraClassificationViolations(
            makeRepo({
                'GOVERNANCE.md': regulatoryRole.replace(
                    reportingOwner,
                    'If the scope changes... the maintainer reports. If it changes again… reassess the assignment.',
                ),
            }),
        ),
        [],
    );
    assert.match(
        findCraClassificationViolations(
            makeRepo({
                'GOVERNANCE.md': regulatoryRole.replace(reportingOwner, '…'),
            }),
        ).join('\n'),
        /Reporting owner/,
    );
});

test('F57 requires a populated reporting owner within the visible regulatory section', () => {
    const regulatoryRole = conformingPackage['GOVERNANCE.md'];
    const rolesWithoutOwner = [
        regulatoryRole.replace(
            '### Reporting owner\n\nThe maintainer reports under Article 14 if manufacturer scope applies later.',
            'Article 14 reporting could apply.',
        ),
        regulatoryRole.replace(
            'The maintainer reports under Article 14 if manufacturer scope applies later.',
            '<!-- The maintainer. -->\n\n~~~~markdown\n~~~\nThe maintainer.\n~~~~',
        ),
        regulatoryRole.replace(
            'The maintainer reports under Article 14 if manufacturer scope applies later.',
            '#### Responsibilities',
        ),
    ];

    for (const roleWithoutOwner of rolesWithoutOwner) {
        assert.match(
            findCraClassificationViolations(
                makeRepo({
                    'GOVERNANCE.md': `${roleWithoutOwner}\n## Other roles\n\n### Reporting owner\n\nThe maintainer.`,
                }),
            ).join('\n'),
            /Reporting owner/,
        );
    }

    const fencedExample = `\`\`\`markdown\n${regulatoryRole}\n\`\`\``;

    assert.match(
        findCraClassificationViolations(
            makeRepo({ 'GOVERNANCE.md': fencedExample }),
        ).join('\n'),
        /no "Regulatory role" section/,
    );
    assert.deepEqual(
        findCraClassificationViolations(
            makeRepo({
                'GOVERNANCE.md': `${fencedExample}\n\n${regulatoryRole}`,
            }),
        ),
        [],
    );
});

test('F57 is staged: warns until adopted or 2027-03-01', () => {
    const root = makeRepo({
        ...conformingPackage,
        'GOVERNANCE.md': '# Governance\n',
    });
    /** @type {string[]} */
    const warnings = [];

    assert.deepEqual(
        findConventionViolations(
            root,
            { package: true, conventions: {} },
            { today: '2026-12-15', warnings },
        ),
        [],
    );
    assert.match(warnings.join('\n'), /F57 .*Regulatory role/);
    assert.match(
        findConventionViolations(
            root,
            { package: true, conventions: { adopted: ['F57'] } },
            { today: '2026-12-15' },
        ).join('\n'),
        /F57 /,
    );
    assert.match(
        findConventionViolations(
            root,
            { package: true, conventions: {} },
            { today: '2027-03-01' },
        ).join('\n'),
        /F57 /,
    );
});

test('F57 with F43 allows a private repository without GOVERNANCE.md', () => {
    const divergence = {
        reason: 'Private repository',
        decision: 'decisions/example-private-repository',
        review_by: '2027-06-01',
    };
    const root = makeRepo({
        ...conformingPackage,
    });

    fs.rmSync(path.join(root, 'GOVERNANCE.md'));

    const config = {
        package: true,
        conventions: {
            adopted: ['F43', 'F57'],
            divergences: { F43: divergence, F57: divergence },
        },
    };

    assert.doesNotMatch(
        findConventionViolations(root, config, {
            today: '2026-12-15',
        }).join('\n'),
        /F57 .*passes; remove its divergence|F43 .*passes; remove its divergence/,
    );
    assert.equal(
        findConventionViolations(root, config, {
            today: '2026-12-15',
        }).filter((error) => /\bF57\b/.test(error)).length,
        0,
    );

    /** @type {string[]} */
    const warnings = [];

    assert.deepEqual(
        findConventionViolations(
            root,
            {
                package: true,
                conventions: {
                    divergences: { F43: divergence },
                },
            },
            { today: '2026-12-15', warnings },
        ),
        [],
    );
    assert.match(warnings.join('\n'), /F57 .*GOVERNANCE\.md is missing/);
});

test('the alignment report lists the legal rules before the first stable release', () => {
    const root = makeRepo(
        {
            'CHANGELOG.md': '# Changelog\n\n## [1.0.0-beta.1] - 2026-11-01\n',
            'SECURITY.md': '# Security policy\n',
        },
        'qiick/demo-app',
    );
    const errors = findConventionViolations(
        root,
        { app: true, conventions: {} },
        { today: '2026-12-01', isAlignmentReport: true },
    ).join('\n');

    assert.match(errors, /F37 /);
    assert.match(errors, /F38 /);
    assert.match(errors, /F40 /);
});

test('F38 needs a calendar date or the period after the next major on every supported row', () => {
    const policy = (rows) =>
        `# Security policy\n\n## Supported versions\n\n| Version | Security fixes | Supported until |\n| --- | --- | --- |\n${rows}\n## Security updates\n\nWith a CVE.\n`;
    const errorsFor = (rows) =>
        laterConventionErrors(
            makeRepo({ ...conformingPackage, 'SECURITY.md': policy(rows) }),
            adopted,
        );

    assert.equal(
        errorsFor('| 2.x | Yes | 2031-11-24 |\n| 1.x | No | ended |\n'),
        '',
    );
    assert.equal(
        errorsFor(
            '| 2.x | Yes | 6 months after the next major version ships |\n| 1.x | Yes, security fixes only | 2031-11-24 |\n',
        ),
        '',
    );
    assert.match(
        errorsFor('| 2.x | Yes | after the next major version ships |\n'),
        /F38 .*"2\.x" has no valid end date/,
    );
    assert.match(
        errorsFor('| 2.x | Yes | 2031-02-30 |\n'),
        /F38 .*"2\.x" has no valid end date/,
    );
    assert.match(
        errorsFor('| 2.x | Yes | 2030-13-01 |\n'),
        /F38 .*"2\.x" has no valid end date/,
    );
    assert.match(
        errorsFor(
            '| 2.x | Yes | 2031-11-24 |\n| 1.x | Yes, as a patch | soon |\n',
        ),
        /F38 .*"1\.x" has no valid end date/,
    );
});

test('F39 reads the top-level openapi version, not a comment', () => {
    const errorsFor = (document, name = 'demo-v1.yaml') =>
        laterConventionErrors(
            makeRepo(
                { [`resources/openapi/${name}`]: document },
                'qiick/demo-app',
            ),
            { app: true, conventions: { adopted: stagedIds } },
        );

    assert.match(
        errorsFor('# openapi: 3.1.0\nopenapi: 3.0.3\n'),
        /F39 .*demo-v1\.yaml/,
    );
    assert.doesNotMatch(errorsFor("openapi: '3.1.1'\ninfo: {}\n"), /F39 /);
    assert.doesNotMatch(
        errorsFor('{"openapi": "3.1.0"}', 'demo-v1.json'),
        /F39 /,
    );
    assert.match(
        errorsFor('{"info": {"openapi": "3.1.0"}}', 'demo-v1.json'),
        /F39 /,
    );
});

test('F42 accepts rows without outer pipes and private advisory references', () => {
    const page = evidencedTraceabilityPage
        .replace(/^\| (API1:2023 .*) \|$/m, '$1')
        .replace(
            /^\| CWE-79 +\|[^|]*\|[^|]*\|[^|]*\|$/m,
            '| CWE-79 | Cross-site Scripting | Gap | tracked in GHSA-2mwj-jgfg-c694 \\| privately |',
        );
    const errors = laterConventionErrors(
        makeRepo({ 'docs/security-traceability.md': page }, 'qiick/demo-app'),
        { app: true, conventions: { adopted: stagedIds } },
    );

    assert.doesNotMatch(errors, /F42 /);
});

test('supplyChainFixturePaths must be repo-relative directory globs', () => {
    assert.match(
        validateSupplyChainFixturePaths(['../tests/**']).join('\n'),
        /without \.\. segments/,
    );
    assert.deepEqual(
        validateSupplyChainFixturePaths(['tests/Fixtures/**']),
        [],
    );
});

test('dependabotExcludeGlobForFixtureRoot is relative to the update directory', () => {
    assert.equal(
        dependabotExcludeGlobForFixtureRoot('/', 'tests/Fixtures/**'),
        'tests/Fixtures/**',
    );
    assert.equal(
        dependabotExcludeGlobForFixtureRoot(
            '/packages/sdk',
            'tests/Fixtures/**',
        ),
        '../../tests/Fixtures/**',
    );
});

test('parseDependabotUpdateEntries reads quoted ecosystems and exclude-paths', () => {
    const entries = parseDependabotUpdateEntries(`version: 2
updates:
  - package-ecosystem: "composer"
    directory: "/"
    exclude-paths:
      - "tests/Fixtures/**"
  - package-ecosystem: docker
    directory: /
`);

    assert.equal(entries.length, 2);
    assert.deepEqual(entries[0].excludePaths, ['tests/Fixtures/**']);
    assert.equal(entries[1].ecosystem, 'docker');
    assert.deepEqual(entries[1].excludePaths, []);
});

test('F24 requires Dependabot exclude-paths and gitignore when supplyChainFixturePaths is set', () => {
    const dependabotWithExclusions =
        'version: 2\nupdates:\n  - package-ecosystem: composer\n    directory: /\n    exclude-paths:\n      - tests/Fixtures/**\n  - package-ecosystem: github-actions\n    directory: /\n    exclude-paths:\n      - tests/Fixtures/**\n';
    const gitignoreWithFixtureLocks = [
        '/tests/Fixtures/**/composer.lock',
        '/tests/Fixtures/**/package-lock.json',
        '/tests/Fixtures/**/pnpm-lock.yaml',
        '/tests/Fixtures/**/yarn.lock',
    ].join('\n');
    const config = {
        package: true,
        conventions: { adopted: stagedIds },
        supplyChainFixturePaths: ['tests/Fixtures/**'],
    };

    assert.doesNotMatch(
        findConventionViolations(
            makeRepo({
                ...conformingPackage,
                '.github/dependabot.yml': dependabotWithExclusions,
                '.gitignore': gitignoreWithFixtureLocks,
            }),
            config,
        ).join('\n'),
        /exclude-paths/,
    );
    const missingFixtureSetup = findConventionViolations(
        makeRepo({ ...conformingPackage }),
        config,
    ).join('\n');

    assert.ok(missingFixtureSetup.includes('fixture lock files'));
    assert.ok(missingFixtureSetup.includes('composer.lock'));
});

test('F24 does not require fixture exclude-paths on an unrelated Dependabot directory', () => {
    const gitignoreWithFixtureLocks = [
        '/tests/Fixtures/**/composer.lock',
        '/tests/Fixtures/**/package-lock.json',
        '/tests/Fixtures/**/pnpm-lock.yaml',
        '/tests/Fixtures/**/yarn.lock',
    ].join('\n');
    const config = {
        package: true,
        conventions: { adopted: stagedIds },
        supplyChainFixturePaths: ['tests/Fixtures/**'],
    };

    assert.doesNotMatch(
        findConventionViolations(
            makeRepo({
                ...conformingPackage,
                '.github/dependabot.yml': `version: 2
updates:
  - package-ecosystem: composer
    directory: /
    exclude-paths:
      - tests/Fixtures/**
  - package-ecosystem: composer
    directory: /packages/sdk
`,
                '.gitignore': gitignoreWithFixtureLocks,
            }),
            config,
        ).join('\n'),
        /packages\/sdk.*exclude-paths/,
    );
});

test('parseDependabotUpdateEntries reads directory-first blocks and directories lists', () => {
    const entries = parseDependabotUpdateEntries(`version: 2
updates:
  - directory: /
    package-ecosystem: composer
    exclude-paths:
      - tests/Fixtures/**
  - package-ecosystem: npm
    directories:
      - /packages/sdk
      - /packages/ui
    exclude-paths:
      - vendor/**
`);

    assert.equal(entries.length, 3);
    assert.equal(entries[0].ecosystem, 'composer');
    assert.deepEqual(entries[0].excludePaths, ['tests/Fixtures/**']);
    assert.equal(entries[1].directory, '/packages/sdk');
    assert.equal(entries[2].directory, '/packages/ui');
});

test('F24 fails when a directory-first update overlaps fixtures but omits exclude-paths', () => {
    const config = {
        package: true,
        conventions: { adopted: stagedIds },
        supplyChainFixturePaths: ['tests/Fixtures/**'],
    };

    assert.match(
        findConventionViolations(
            makeRepo({
                ...conformingPackage,
                '.github/dependabot.yml': `version: 2
updates:
  - directory: /
    package-ecosystem: composer
`,
                '.gitignore': '/tests/Fixtures/**/composer.lock',
            }),
            config,
        ).join('\n'),
        /exclude-paths.*tests\/Fixtures/,
    );
});

test('dependabotUpdateOverlapsFixture matches nested and parent update scopes', () => {
    assert.equal(
        dependabotUpdateOverlapsFixture('/', 'tests/Fixtures/**'),
        true,
    );
    assert.equal(
        dependabotUpdateOverlapsFixture('/packages/sdk', 'tests/Fixtures/**'),
        false,
    );
    assert.equal(
        dependabotUpdateOverlapsFixture('/tests', 'tests/Fixtures/**'),
        true,
    );
    assert.equal(
        dependabotUpdateOverlapsFixture(
            '/tests/Fixtures/vulnerable',
            'tests/Fixtures/**',
        ),
        true,
    );
    assert.equal(
        dependabotExcludeGlobForFixtureRoot(
            '/tests/Fixtures/vulnerable',
            'tests/Fixtures/**',
        ),
        '**',
    );
});

test('F24 fails when a fixture-nested Dependabot update omits exclude-paths', () => {
    const config = {
        package: true,
        conventions: { adopted: stagedIds },
        supplyChainFixturePaths: ['tests/Fixtures/**'],
    };

    assert.match(
        findConventionViolations(
            makeRepo({
                ...conformingPackage,
                '.github/dependabot.yml': `version: 2
updates:
  - package-ecosystem: composer
    directory: /tests/Fixtures/vulnerable
`,
                '.gitignore': '/tests/Fixtures/**/composer.lock',
            }),
            config,
        ).join('\n'),
        /exclude-paths.*\*\*/,
    );
});

test('F24 fails when gitignore re-includes a nested fixture lock path', () => {
    const config = {
        package: true,
        conventions: { adopted: stagedIds },
        supplyChainFixturePaths: ['tests/Fixtures/**'],
    };
    const dependabotWithExclusions =
        'version: 2\nupdates:\n  - package-ecosystem: composer\n    directory: /\n    exclude-paths:\n      - tests/Fixtures/**\n  - package-ecosystem: github-actions\n    directory: /\n    exclude-paths:\n      - tests/Fixtures/**\n';

    assert.match(
        findConventionViolations(
            makeRepo({
                ...conformingPackage,
                '.github/dependabot.yml': dependabotWithExclusions,
                '.gitignore': [
                    '/tests/Fixtures/**/composer.lock',
                    '!tests/Fixtures/vulnerable/composer.lock',
                ].join('\n'),
                'tests/Fixtures/vulnerable/composer.lock': '{}',
            }),
            config,
        ).join('\n'),
        /for example `tests\/Fixtures\/vulnerable\/composer\.lock`/,
    );
});

test('fixtureLockProbePaths includes tracked locks under the fixture tree', () => {
    const root = makeRepo({
        'tests/Fixtures/vulnerable/composer.lock': '{}',
    });

    assert.ok(
        fixtureLockProbePaths(
            root,
            'tests/Fixtures/**',
            'composer.lock',
        ).includes('tests/Fixtures/vulnerable/composer.lock'),
    );
});

test('gitignoreIgnoresCommittedPath rejects negated and comment-only rules', () => {
    const probe = 'tests/Fixtures/demo/composer.lock';

    assert.equal(
        gitignoreIgnoresCommittedPath(
            '!tests/Fixtures/**/composer.lock',
            probe,
        ),
        false,
    );
    assert.equal(
        gitignoreIgnoresCommittedPath(
            'tests/Fixtures/**/composer.lock\n!tests/Fixtures/**/composer.lock',
            probe,
        ),
        false,
    );
    assert.equal(
        gitignoreIgnoresCommittedPath(
            '# tests/Fixtures/**/composer.lock',
            probe,
        ),
        false,
    );
    assert.equal(
        gitignoreIgnoresCommittedPath(
            '/tests/Fixtures/**/composer.lock',
            probe,
        ),
        true,
    );
});

test('F24 ignores gitignore comments that only mention fixture lock paths', () => {
    const dependabotWithExclusions =
        'version: 2\nupdates:\n  - package-ecosystem: composer\n    directory: /\n    exclude-paths:\n      - tests/Fixtures/**\n  - package-ecosystem: github-actions\n    directory: /\n    exclude-paths:\n      - tests/Fixtures/**\n';
    const config = {
        package: true,
        conventions: { adopted: stagedIds },
        supplyChainFixturePaths: ['tests/Fixtures/**'],
    };

    assert.match(
        findConventionViolations(
            makeRepo({
                ...conformingPackage,
                '.github/dependabot.yml': dependabotWithExclusions,
                '.gitignore':
                    '# /tests/Fixtures/**/composer.lock is ignored in production only',
            }),
            config,
        ).join('\n'),
        /must ignore `composer\.lock`/,
    );
});

test('F24 does not take an SBOM-only attestation for image provenance', () => {
    const imageWorkflow = (attestStep) =>
        `jobs:\n  image:\n    steps:\n      - uses: docker/build-push-action@0000000000000000000000000000000000000000 # v6\n        with:\n          push: true\n${attestStep}`;
    const errorsFor = (attestStep) =>
        findConventionViolations(
            makeRepo({
                ...conformingPackage,
                '.github/workflows/image.yml': imageWorkflow(attestStep),
            }),
            adopted,
        ).join('\n');

    assert.match(
        errorsFor(
            '      - uses: actions/attest@1e69f48acb82d1966a394da916b4c1698aa569d6 # v4.2.2\n        with:\n          subject-path: image.tar\n          sbom-path: sbom.json\n',
        ),
        /F24 .*Docker image without/,
    );
    assert.doesNotMatch(
        errorsFor(
            '      - uses: actions/attest@1e69f48acb82d1966a394da916b4c1698aa569d6 # v4.2.2\n        with:\n          subject-path: image.tar\n',
        ),
        /F24 /,
    );
});

test('the SECURITY.md template passes F38 and F41', () => {
    const template = fs.readFileSync(
        new URL('../standards/templates/SECURITY.md', import.meta.url),
        'utf8',
    );

    assert.doesNotMatch(
        laterConventionErrors(
            makeRepo({ ...conformingPackage, 'SECURITY.md': template }),
            adopted,
        ),
        /F19 |F38 |F41 /,
    );
});

test('F55 requires llms.txt; robots and llms-full only when conventions.site is true', () => {
    const policyTemplate = fs.readFileSync(
        new URL(
            '../standards/templates/robots-ai-crawlers.txt',
            import.meta.url,
        ),
        'utf8',
    );
    const llms = '# Demo\n\n> One line.\n';
    const full = '# Demo full\n';
    const siteOptions = { isPublicSite: true };

    assert.match(
        findAiReadableDocsViolations(makeRepo({})).join('\n'),
        /llms\.txt is missing/,
    );

    // A product Laravel public/robots.txt must not trigger site checks.
    assert.deepEqual(
        findAiReadableDocsViolations(
            makeRepo({
                'llms.txt': llms,
                'public/robots.txt': 'User-agent: *\nAllow: /\n',
            }),
        ),
        [],
    );

    assert.match(
        findAiReadableDocsViolations(
            makeRepo({ 'llms.txt': llms }),
            siteOptions,
        ).join('\n'),
        /robots\.txt is missing/,
    );

    const trainingAllowed = [
        'User-agent: GPTBot',
        'Allow: /',
        '',
        'User-agent: *',
        'Allow: /',
        '',
    ].join('\n');

    assert.match(
        findAiReadableDocsViolations(
            makeRepo({
                'llms.txt': llms,
                'public/robots.txt': trainingAllowed,
            }),
            siteOptions,
        ).join('\n'),
        /GPTBot must have its own group with Disallow: \//,
    );

    assert.match(
        findAiReadableDocsViolations(
            makeRepo({
                'llms.txt': llms,
                'llms-full.txt': full,
                'robots.txt': `${policyTemplate}\nUser-agent: OAI-SearchBot\nDisallow: /\n`,
            }),
            siteOptions,
        ).join('\n'),
        /OAI-SearchBot must not Disallow: \//,
    );

    assert.match(
        findAiReadableDocsViolations(
            makeRepo({
                'llms.txt': llms,
                'llms-full.txt': full,
                'robots.txt': 'User-agent: *\nDisallow: /\n',
            }),
            siteOptions,
        ).join('\n'),
        /User-agent: \* must not Disallow: \//,
    );

    assert.match(
        findAiReadableDocsViolations(
            makeRepo({
                'llms.txt': llms,
                'public/robots.txt': policyTemplate,
            }),
            siteOptions,
        ).join('\n'),
        /llms-full\.txt is missing/,
    );

    assert.deepEqual(
        findAiReadableDocsViolations(
            makeRepo({
                'llms.txt': llms,
                'public/llms-full.txt': full,
                'public/robots.txt': policyTemplate,
            }),
            siteOptions,
        ),
        [],
    );

    const groups = parseRobotsGroups(policyTemplate);
    assert.ok(
        groups.some(
            (group) =>
                group.userAgents.includes('GPTBot') && group.hasDisallowRoot,
        ),
    );
    assert.equal(
        groups.some((group) => group.userAgents.includes('OAI-SearchBot')),
        false,
    );
    // Google-Extended stays allowed (grounding); revisit __usage_ai-training in 2027.
    assert.equal(
        groups.some(
            (group) =>
                group.userAgents.includes('Google-Extended') &&
                group.hasDisallowRoot,
        ),
        false,
    );

    assert.match(
        findAiReadableDocsViolations(
            makeRepo({
                'llms.txt': llms,
                'llms-full.txt': full,
                'robots.txt': `${policyTemplate}\nUser-agent: Google-Extended\nDisallow: /\n`,
            }),
            siteOptions,
        ).join('\n'),
        /Google-Extended must not Disallow: \//,
    );

    const f55Errors = findConventionViolations(
        makeRepo({ ...conformingPackage }),
        {
            package: true,
            conventions: { adopted: ['F55'] },
        },
    ).filter((error) => error.includes('F55'));

    assert.match(f55Errors.join('\n'), /llms\.txt is missing/);

    const siteWithoutRobots = findConventionViolations(
        makeRepo({ ...conformingPackage, 'llms.txt': llms }),
        {
            package: true,
            conventions: { adopted: ['F55'], site: true },
        },
    ).filter((error) => error.includes('F55'));

    assert.match(siteWithoutRobots.join('\n'), /robots\.txt is missing/);
});
