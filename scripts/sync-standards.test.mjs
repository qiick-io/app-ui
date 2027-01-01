import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
    qiickRatchetedRuleIds,
    qiickRatchetedRules,
} from '../standards/eslint/qiick-standards.eslint.js';
import { findBlockBegins, syncStandards } from './sync-standards.mjs';

const LEGACY_BLOCK_BEGIN =
    '<!-- qiick-standards:begin. Generated from qiick-io/app-ui standards: do not edit inside this block, run the sync (see qiick-standards.json). -->';
const LEGACY_BLOCK_END = '<!-- qiick-standards:end -->';
const LEGACY_BLOCK_BEGIN_OLD_HEADER =
    '<!-- qiick-standards:begin. Older header wording from a prior app-ui pin. -->';
const VISIBLE_BLOCK_BEGIN =
    '> **qiick-standards:begin.** Generated from qiick-io/app-ui standards. Do not edit inside this block; run the sync (see `qiick-standards.json`).';
const VISIBLE_BLOCK_END = '> **qiick-standards:end.**';

const governanceFiles = Object.fromEntries(
    ['GOVERNANCE.md', 'CONTRIBUTING.md', 'CODE_OF_CONDUCT.md'].map((file) => [
        file,
        fs.readFileSync(
            new URL(`../standards/templates/${file}`, import.meta.url),
            'utf8',
        ),
    ]),
);

const temporaryRoots = new Set();

test.afterEach(() => {
    for (const root of temporaryRoots) {
        fs.rmSync(root, { force: true, recursive: true });
        temporaryRoots.delete(root);
    }
});

/**
 * A throwaway repo with a qiick-standards.json and the given files.
 * @param {Record<string, unknown>} config
 * @param {Record<string, string>} [files]
 */
function makeRepo(config, files = {}) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'qiick-standards-'));
    temporaryRoots.add(root);

    fs.writeFileSync(
        path.join(root, 'qiick-standards.json'),
        JSON.stringify(config),
    );

    // Every product must ignore the local graph; default fixtures pass that check.
    if (!Object.hasOwn(files, '.gitignore')) {
        files = { '.gitignore': '/graphify-out/\n', ...files };
    }

    if (config.app === true || config.package === true) {
        files = { ...governanceFiles, ...files };
    }

    for (const [file, content] of Object.entries(files)) {
        fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        fs.writeFileSync(path.join(root, file), content);
    }

    return root;
}

const read = (root, file) => fs.readFileSync(path.join(root, file), 'utf8');

/** Dependency-aligned Composer package for tests whose warnings concern erasure. */
const alignedPackageManifest = JSON.stringify({
    require: { php: '^8.4' },
    'require-dev': {
        'orchestra/testbench': '^10.0 || ^11.0',
        'pestphp/pest': '^4.0',
        'pestphp/pest-plugin-mutate': '^4.0',
        'nunomaduro/collision': '^8.5',
        'larastan/larastan': '^3.3',
        'phpstan/phpstan': '^2.1',
        'laravel/pint': '^1.30',
    },
});

/** A package CI that consumes the shared matrix and its pull request plan. */
const packageMatrixWorkflow = `
on:
  pull_request:
  schedule:
    - cron: '17 3 * * *'
concurrency:
  group: ci-\${{ github.event_name }}-\${{ github.ref }}
  cancel-in-progress: true
jobs:
  package-matrix:
    uses: qiick-io/app-ui/.github/workflows/package-matrix.yml@v0.13.0
  tests:
    needs: package-matrix
    strategy:
      matrix: \${{ fromJSON(needs.package-matrix.outputs.matrix) }}
    steps:
      - if: \${{ !matrix.skip }}
        run: vendor/bin/pest
  databases:
    needs: package-matrix
    strategy:
      matrix:
        database: \${{ fromJSON(needs.package-matrix.outputs.databases) }}
    steps:
      - if: needs.package-matrix.outputs.run-databases == 'true'
        run: vendor/bin/pest
  phpstan:
    needs: package-matrix
    steps:
      - if: needs.package-matrix.outputs.docs-only != 'true'
        run: vendor/bin/phpstan analyse
  nightly-failure:
    if: failure() && github.event_name == 'schedule'
    steps:
      - run: gh issue create --title "Nightly CI failed"
`;

test('removes nested repo fixtures after the test that owns them', async (testContext) => {
    let root;
    await testContext.test('creates a repo fixture', () => {
        root = makeRepo({}, { 'docs/agents/example.md': 'example' });
        assert.ok(fs.existsSync(path.join(root, 'docs/agents/example.md')));
    });

    assert.equal(fs.existsSync(root), false);
});

test('a synced repo passes the check', () => {
    const root = makeRepo({ uiPreset: 'Blue', php: true, eslint: true });

    syncStandards(root, { isCheck: false });

    assert.deepEqual(syncStandards(root, { isCheck: true }), []);
    assert.match(
        read(root, 'docs/agents/ui.md'),
        /This repo's preset: \*\*Blue\*\*/,
    );
    assert.match(read(root, 'CLAUDE.md'), /^@AGENTS\.md$/m);
    assert.ok(
        fs.existsSync(path.join(root, 'tests/Arch/naming-architecture.php')),
    );
    assert.ok(fs.existsSync(path.join(root, 'qiick-standards.eslint.js')));
    assert.ok(
        fs.existsSync(
            path.join(root, 'tests/Conformance/ConformanceSuiteTest.php'),
        ),
    );
    assert.ok(fs.existsSync(path.join(root, 'tests/Conformance/hooks.php')));
    assert.ok(
        fs.existsSync(
            path.join(root, 'tests/Conformance/Support/ConformanceRunner.php'),
        ),
    );
});

test('a repo without UI or PHP gets neither the UI rules nor the arch test', () => {
    const root = makeRepo({});

    syncStandards(root, { isCheck: false });

    assert.doesNotMatch(read(root, 'AGENTS.md'), /docs\/agents\/ui\.md/);
    assert.ok(
        !fs.existsSync(
            path.join(root, '.cursor/rules/accessibility-and-theme.mdc'),
        ),
    );
    assert.ok(
        !fs.existsSync(
            path.join(root, 'tests/Arch/NamingArchitectureTest.php'),
        ),
    );
});

test('repo text outside the block survives the sync', () => {
    const root = makeRepo(
        {},
        {
            'AGENTS.md': '## Repository rules\n\nKeep it small.\n',
        },
    );

    syncStandards(root, { isCheck: false });
    fs.appendFileSync(path.join(root, 'AGENTS.md'), '\nAnother local rule.\n');

    const agents = read(root, 'AGENTS.md');

    assert.ok(agents.startsWith('> **qiick-standards:begin.**'));
    assert.match(agents, /Keep it small\./);
    assert.deepEqual(syncStandards(root, { isCheck: true }), []);

    // A second sync replaces the block in place and keeps the rest.
    syncStandards(root, { isCheck: false });
    assert.equal(read(root, 'AGENTS.md'), agents);
});

test('migrates when legacy closing delimiter is followed by one newline before repo text', () => {
    const root = makeRepo(
        {},
        {
            'AGENTS.md': `${LEGACY_BLOCK_BEGIN}\n\nStale inline rule.\n\n${LEGACY_BLOCK_END}\n## Repository rules\n\nKeep it small.\n`,
        },
    );

    syncStandards(root, { isCheck: false });
    const agents = read(root, 'AGENTS.md');
    const afterEnd = agents.split(VISIBLE_BLOCK_END)[1];

    assert.equal(afterEnd?.slice(0, 2), '\n\n');
    assert.match(agents, /^> \*\*qiick-standards:begin/m);
    assert.match(agents, /## Repository rules/);
    assert.deepEqual(syncStandards(root, { isCheck: true }), []);

    syncStandards(root, { isCheck: false });
    assert.equal(read(root, 'AGENTS.md'), agents);
});

test('check rejects a single newline between the managed block and repository-owned text', () => {
    const root = makeRepo({});

    syncStandards(root, { isCheck: false });

    const agentsPath = path.join(root, 'AGENTS.md');
    const agents =
        read(root, 'AGENTS.md').replace(/\n?$/, '') +
        '\n\n## Repository rules\n\nLocal only.\n';
    const escapedEnd = VISIBLE_BLOCK_END.replaceAll(
        /[.*+?^${}()|[\]\\]/g,
        '\\$&',
    );

    fs.writeFileSync(
        agentsPath,
        agents.replace(new RegExp(`(${escapedEnd})\\n\\n`), '$1\n'),
    );

    assert.deepEqual(syncStandards(root, { isCheck: true }), [
        'AGENTS.md: repository-owned Markdown must be separated from the qiick-standards block by a blank line.',
    ]);
});

test('preserves repository-owned indentation outside the managed block', () => {
    const repositoryOwned =
        '## Repository rules\n\n    npm run lint\n\n> **Note.** Local only.\n';
    const root = makeRepo({}, { 'AGENTS.md': repositoryOwned });

    syncStandards(root, { isCheck: false });
    const agents = read(root, 'AGENTS.md');
    const afterManagedBlock = agents.split('> **qiick-standards:end.**')[1];

    assert.equal(afterManagedBlock, `\n\n${repositoryOwned}`);
    assert.deepEqual(syncStandards(root, { isCheck: true }), []);

    syncStandards(root, { isCheck: false });
    assert.equal(read(root, 'AGENTS.md'), agents);
});

test('the byte budget covers repo-owned text and warns before failing', () => {
    const root = makeRepo({});

    syncStandards(root, { isCheck: false });

    const agentsPath = path.join(root, 'AGENTS.md');
    const agents = read(root, 'AGENTS.md');

    const repositoryOwnedSeparator = '\n\n';

    for (const size of [9_999, 10_000, 16_000, 16_001]) {
        // Two-byte characters catch checks that count JavaScript string length.
        const paddingBytes =
            size -
            Buffer.byteLength(agents) -
            Buffer.byteLength(repositoryOwnedSeparator);

        fs.writeFileSync(
            agentsPath,
            agents +
                repositoryOwnedSeparator +
                'é'.repeat(Math.floor(paddingBytes / 2)) +
                ' '.repeat(paddingBytes % 2),
        );

        const warnings = [];
        const errors = syncStandards(root, { isCheck: true, warnings });

        assert.equal(errors.length, size > 16_000 ? 1 : 0);
        assert.equal(warnings.length, size >= 10_000 && size <= 16_000 ? 1 : 0);
    }
});

test('both generated and repo-owned topic links require a nonempty file', () => {
    const root = makeRepo(
        {},
        {
            'AGENTS.md':
                '- Read [local rules](docs/agents/local-rules.md#checks) before changing contracts.\n',
        },
    );

    syncStandards(root, { isCheck: false });
    fs.rmSync(path.join(root, 'docs/agents/testing.md'));

    assert.deepEqual(syncStandards(root, { isCheck: true }), [
        'AGENTS.md: linked topic docs/agents/local-rules.md is missing.',
        'docs/agents/testing.md is missing.',
    ]);

    const topicPath = path.join(root, 'docs/agents/local-rules.md');

    fs.writeFileSync(topicPath, ' \n');
    syncStandards(root, { isCheck: false });

    assert.deepEqual(syncStandards(root, { isCheck: true }), [
        'AGENTS.md: linked topic docs/agents/local-rules.md is empty.',
    ]);

    fs.writeFileSync(topicPath, '# Checks\n');
    assert.deepEqual(syncStandards(root, { isCheck: true }), []);
});

test('inline Boost guidelines must be moved and disabled without losing their text', () => {
    const boost =
        '<laravel-boost-guidelines>\nboost\n</laravel-boost-guidelines>';
    const agentFiles = [
        'AGENTS.md',
        'CLAUDE.md',
        '.github/copilot-instructions.md',
    ];
    const root = makeRepo(
        {},
        {
            ...Object.fromEntries(
                agentFiles.map((file) => [file, `${boost}\n`]),
            ),
        },
    );

    syncStandards(root, { isCheck: false });

    for (const file of agentFiles) {
        assert.ok(read(root, file).includes(boost));
    }

    assert.deepEqual(syncStandards(root, { isCheck: true }), [
        ...agentFiles.map(
            (file) =>
                `${file}: move the Laravel Boost guidelines to docs/agents/laravel-boost.md and link to it from AGENTS.md before Laravel work.`,
        ),
    ]);

    for (const file of agentFiles.slice(1)) {
        fs.writeFileSync(
            path.join(root, file),
            read(root, file).replace(boost, ''),
        );
    }

    fs.writeFileSync(
        path.join(root, 'AGENTS.md'),
        read(root, 'AGENTS.md').replace(
            boost,
            '- Read [Boost](docs/agents/laravel-boost.md) before touching Laravel.',
        ),
    );
    fs.writeFileSync(
        path.join(root, 'docs/agents/laravel-boost.md'),
        'boost\n',
    );
    assert.deepEqual(syncStandards(root, { isCheck: true }), []);
});

test('the Boost update configuration explicitly disables inline guidelines', () => {
    const root = makeRepo({});
    const boostPath = path.join(root, 'boost.json');

    syncStandards(root, { isCheck: false });

    for (const guidelines of [true, undefined, 'false', false]) {
        fs.writeFileSync(
            boostPath,
            JSON.stringify({ guidelines, skills: ['laravel-best-practices'] }),
        );

        assert.deepEqual(
            syncStandards(root, { isCheck: true }),
            guidelines === false
                ? []
                : [
                      'boost.json: set "guidelines": false before running boost:install or boost:update.',
                  ],
        );
    }

    fs.writeFileSync(boostPath, '{"guidelines":false,"mcp":true}');
    assert.deepEqual(syncStandards(root, { isCheck: true }), []);
});

test('an edit inside a block or a managed file fails the check', () => {
    const root = makeRepo({ php: true });

    syncStandards(root, { isCheck: false });
    fs.writeFileSync(
        path.join(root, 'AGENTS.md'),
        read(root, 'AGENTS.md').replace(
            'Agents never merge PRs.',
            'Agents may merge PRs.',
        ),
    );
    fs.appendFileSync(
        path.join(root, 'tests/Arch/NamingArchitectureTest.php'),
        '// local\n',
    );

    assert.deepEqual(syncStandards(root, { isCheck: true }), [
        'AGENTS.md: the qiick-standards block differs from the standards (edit outside the block only).',
        'tests/Arch/NamingArchitectureTest.php differs from the standards.',
    ]);
});

test('a second managed block fails even when the first block matches', () => {
    const root = makeRepo({});

    syncStandards(root, { isCheck: false });
    fs.appendFileSync(path.join(root, 'AGENTS.md'), read(root, 'AGENTS.md'));

    assert.deepEqual(syncStandards(root, { isCheck: true }), [
        'AGENTS.md must contain exactly one qiick-standards block.',
    ]);
});

test('migrates legacy HTML comment block delimiters to visible markers', () => {
    const root = makeRepo(
        {},
        {
            'AGENTS.md': `## Repository rules\n\nKeep it small.\n\n${LEGACY_BLOCK_BEGIN}\n\n# qiick standards\n\nStale inline rule.\n\n${LEGACY_BLOCK_END}\n`,
        },
    );

    syncStandards(root, { isCheck: false });
    const agents = read(root, 'AGENTS.md');

    assert.match(agents, /^## Repository rules/m);
    assert.match(agents, /Keep it small\./);
    assert.doesNotMatch(agents, /<!-- qiick-standards:(begin|end)/);
    assert.match(agents, /> \*\*qiick-standards:begin\.\*\*/);
    assert.match(agents, /> \*\*qiick-standards:end\.\*\*/);
    assert.equal(findBlockBegins(agents).length, 1);
    assert.deepEqual(syncStandards(root, { isCheck: true }), []);
});

test('detects duplicate blocks when legacy and visible delimiters both appear', () => {
    const root = makeRepo({});

    syncStandards(root, { isCheck: false });
    fs.appendFileSync(
        path.join(root, 'AGENTS.md'),
        `\n${LEGACY_BLOCK_BEGIN}\n\n${LEGACY_BLOCK_END}\n`,
    );

    assert.deepEqual(syncStandards(root, { isCheck: true }), [
        'AGENTS.md must contain exactly one qiick-standards block.',
    ]);
});

test('rejects an extra legacy closing delimiter after a valid block', () => {
    const root = makeRepo({});

    syncStandards(root, { isCheck: false });
    fs.appendFileSync(path.join(root, 'AGENTS.md'), `\n${LEGACY_BLOCK_END}\n`);

    assert.deepEqual(syncStandards(root, { isCheck: true }), [
        'AGENTS.md must contain exactly one qiick-standards block.',
    ]);
});

test('rejects an extra visible closing delimiter after a valid block', () => {
    const root = makeRepo({});

    syncStandards(root, { isCheck: false });
    fs.appendFileSync(path.join(root, 'AGENTS.md'), `\n${VISIBLE_BLOCK_END}\n`);

    assert.deepEqual(syncStandards(root, { isCheck: true }), [
        'AGENTS.md must contain exactly one qiick-standards block.',
    ]);
});

test('migrates legacy blocks matched by the stable begin prefix', () => {
    const root = makeRepo(
        {},
        {
            'AGENTS.md': `## Repository rules\n\n${LEGACY_BLOCK_BEGIN_OLD_HEADER}\n\nStale inline rule.\n\n${LEGACY_BLOCK_END}\n`,
        },
    );

    syncStandards(root, { isCheck: false });
    const agents = read(root, 'AGENTS.md');

    assert.match(agents, /Repository rules/);
    assert.doesNotMatch(agents, /<!-- qiick-standards:/);
    assert.equal(findBlockBegins(agents).length, 1);
    assert.deepEqual(syncStandards(root, { isCheck: true }), []);
});

test('sync strips a prepended visible block and a legacy block with an old header', () => {
    const root = makeRepo(
        {},
        {
            'AGENTS.md': `${VISIBLE_BLOCK_BEGIN}\n\nStale visible body.\n\n${VISIBLE_BLOCK_END}\n\n## Repository rules\n\n${LEGACY_BLOCK_BEGIN_OLD_HEADER}\n\nLegacy body.\n\n${LEGACY_BLOCK_END}\n`,
        },
    );

    syncStandards(root, { isCheck: false });
    const agents = read(root, 'AGENTS.md');

    assert.doesNotMatch(agents, /<!-- qiick-standards:/);
    assert.doesNotMatch(agents, /Stale visible body/);
    assert.doesNotMatch(agents, /Legacy body/);
    assert.match(agents, /Repository rules/);
    assert.equal(findBlockBegins(agents).length, 1);
    assert.deepEqual(syncStandards(root, { isCheck: true }), []);
});

test('the repo-owned arch config is written once and never overwritten', () => {
    const root = makeRepo(
        { php: true },
        { 'tests/Arch/naming-architecture.php': '<?php return [];\n' },
    );

    syncStandards(root, { isCheck: false });

    assert.equal(
        read(root, 'tests/Arch/naming-architecture.php'),
        '<?php return [];\n',
    );
});

test('the repo-owned conformance hooks file is written once and never overwritten', () => {
    const root = makeRepo(
        { php: true },
        {
            'tests/Conformance/hooks.php':
                "<?php\n\ndeclare(strict_types=1);\n\nreturn ['assertErasure' => static fn () => null];\n",
        },
    );

    syncStandards(root, { isCheck: false });

    assert.match(read(root, 'tests/Conformance/hooks.php'), /assertErasure/);
});

/** A package CI step that runs the erasure suite by path and proves it ran. */
const ERASURE_CI_FILES = {
    '.github/workflows/tests.yml':
        'jobs:\n  tests:\n    steps:\n      - run: vendor/bin/pest\n      - run: node tests/Erasure/run.mjs\n',
};

test('an opted-in package CI must run the erasure suite by path, whatever phpunit.xml excludes', () => {
    const phpunitExcludingSuite =
        '<phpunit><testsuites><testsuite name="All"><directory>tests</directory><exclude>tests/Erasure</exclude></testsuite></testsuites></phpunit>\n';
    const excludedSuiteRepo = makeRepo(
        { php: true, package: true, erasure: true },
        { 'phpunit.xml': phpunitExcludingSuite },
    );
    const silencedStepRepo = makeRepo(
        { php: true, package: true, erasure: true },
        {
            '.github/workflows/tests.yml':
                'jobs:\n  tests:\n    steps:\n      - run: node tests/Erasure/run.mjs || true\n',
        },
    );
    const runningRepo = makeRepo(
        { php: true, package: true, erasure: true },
        { 'phpunit.xml': phpunitExcludingSuite, ...ERASURE_CI_FILES },
    );

    /** @param {string} root */
    const ciErrors = (root) => {
        syncStandards(root, { isCheck: false });

        return syncStandards(root, { isCheck: true }).filter((message) =>
            message.includes('tests/Erasure/run.mjs'),
        );
    };

    assert.equal(ciErrors(excludedSuiteRepo).length, 1);
    assert.equal(ciErrors(silencedStepRepo).length, 1);
    assert.deepEqual(ciErrors(runningRepo), []);
});

test('the erasure CI step fails when the step or its job tolerates failure, or the job is not required', () => {
    /** @param {string} job */
    const workflow = (job) => ({
        '.github/workflows/tests.yml': `jobs:\n${job}\n  lint:\n    steps:\n      - run: npm run lint\n`,
    });
    const tolerantStepRepo = makeRepo(
        { php: true, package: true, erasure: true },
        workflow(
            '  tests:\n    steps:\n      - run: node tests/Erasure/run.mjs\n        continue-on-error: true',
        ),
    );
    const tolerantJobRepo = makeRepo(
        { php: true, package: true, erasure: true },
        workflow(
            '  tests:\n    continue-on-error: ${{ matrix.experimental }}\n    steps:\n      - run: node tests/Erasure/run.mjs',
        ),
    );
    const unrequiredJobRepo = makeRepo(
        {
            php: true,
            package: true,
            erasure: true,
            requiredChecks: ['lint', 'app-ui-drift / standards'],
        },
        workflow(
            '  tests:\n    steps:\n      - run: node tests/Erasure/run.mjs',
        ),
    );
    const requiredJobRepo = makeRepo(
        {
            php: true,
            package: true,
            erasure: true,
            requiredChecks: ['Tests PHP 8.5', 'lint'],
        },
        workflow(
            '  tests:\n    name: Tests PHP ${{ matrix.php }}\n    continue-on-error: false\n    steps:\n      - run: node tests/Erasure/run.mjs',
        ),
    );

    /** @param {string} root */
    const ciErrors = (root) => {
        syncStandards(root, { isCheck: false });

        return syncStandards(root, { isCheck: true }).filter((message) =>
            message.includes('tests/Erasure/run.mjs'),
        );
    };

    assert.match(ciErrors(tolerantStepRepo).join(), /tolerate its failure/);
    assert.match(ciErrors(tolerantJobRepo).join(), /tolerate its failure/);
    assert.match(ciErrors(unrequiredJobRepo).join(), /requiredChecks/);
    assert.deepEqual(ciErrors(requiredJobRepo), []);
});

test('the erasure CI step rejects every way to tolerate its failure, and partial required-check names', () => {
    const step = '      - run: node tests/Erasure/run.mjs';
    /** @type {Record<string, [string, string[]?]>} loophole => [jobs, requiredChecks] */
    const loopholes = {
        'a shell operator': [
            '  tests:\n    steps:\n      - run: node tests/Erasure/run.mjs || true',
        ],
        'set +e in a multi-line run': [
            '  tests:\n    steps:\n      - run: |\n          set +e\n          node tests/Erasure/run.mjs',
        ],
        'a comment that splits the step from continue-on-error': [
            `  tests:\n    steps:\n${step}\n      # Temporary waiver.\n        continue-on-error: true`,
        ],
        'a quoted continue-on-error key': [
            `  tests:\n    steps:\n${step}\n        "continue-on-error": true`,
        ],
        'continue-on-error as an expression': [
            `  tests:\n    steps:\n${step}\n        continue-on-error: \${{ github.event_name == 'pull_request' }}`,
        ],
        'an if: that can skip the step': [
            `  tests:\n    steps:\n${step}\n        if: \${{ false }}`,
        ],
        'a shell that ignores the exit code': [
            `  tests:\n    steps:\n${step}\n        shell: bash --noprofile --norc {0} || true`,
        ],
        'set +e in a job default shell': [
            `  tests:\n    defaults:\n      run:\n        shell: bash -c "set +e; {0}"\n    steps:\n${step}`,
        ],
        'a required check that only contains the job name': [
            `  tests:\n    steps:\n${step}`,
            ['tests-extra'],
        ],
    };
    const ciErrors = (jobs, requiredChecks) => {
        const root = makeRepo(
            {
                php: true,
                package: true,
                erasure: true,
                ...(requiredChecks ? { requiredChecks } : {}),
            },
            {
                '.github/workflows/tests.yml': `on: pull_request\njobs:\n${jobs}\n`,
            },
        );
        syncStandards(root, { isCheck: false });

        return syncStandards(root, { isCheck: true }).filter((message) =>
            message.includes('tests/Erasure/run.mjs'),
        );
    };

    for (const [loophole, [jobs, requiredChecks]] of Object.entries(
        loopholes,
    )) {
        assert.notDeepEqual(ciErrors(jobs, requiredChecks), [], loophole);
    }

    assert.deepEqual(ciErrors(`  tests:\n    steps:\n${step}`, ['tests']), []);
    assert.deepEqual(
        ciErrors(
            `  tests:\n    name: Tests PHP \${{ matrix.php }}\n    steps:\n${step}`,
            ['Tests PHP 8.5'],
        ),
        [],
    );
});

test('erasure:true without php:true is an error, not a silent no-op', () => {
    const root = makeRepo({ php: false, package: true, erasure: true });

    assert.throws(() => syncStandards(root, { isCheck: false }), /erasure/);
    assert.ok(
        syncStandards(root, { isCheck: true }).some((message) =>
            message.includes('"php": true'),
        ),
    );
});

test('PHP repos get the erasure standard; only erasure:true repos get the suite', () => {
    const appRepo = makeRepo({ php: true });
    const packageRepo = makeRepo({ php: true, package: true });
    const optedInPackageRepo = makeRepo(
        { php: true, package: true, erasure: true },
        ERASURE_CI_FILES,
    );
    const optedOutPackageRepo = makeRepo({
        php: true,
        package: true,
        erasure: false,
    });

    for (const root of [
        appRepo,
        packageRepo,
        optedInPackageRepo,
        optedOutPackageRepo,
    ]) {
        syncStandards(root, { isCheck: false });
    }

    assert.match(read(appRepo, 'AGENTS.md'), /docs\/agents\/erasure\.md/);
    assert.match(read(appRepo, 'AGENTS.md'), /docs\/agents\/users\.md/);
    assert.match(read(appRepo, 'docs/agents/users.md'), /C78/);
    assert.match(read(appRepo, 'docs/agents/erasure.md'), /E14/);

    for (const root of [appRepo, packageRepo, optedOutPackageRepo]) {
        assert.equal(fs.existsSync(path.join(root, 'tests/Erasure')), false);
    }

    assert.match(
        read(optedInPackageRepo, 'tests/Erasure/ErasureConformanceTest.php'),
        /ErasureConformanceRunner::CHECKS/,
    );
    assert.ok(
        fs.existsSync(
            path.join(
                optedInPackageRepo,
                'tests/Erasure/Support/ErasureConformanceRunner.php',
            ),
        ),
    );
    assert.match(
        read(optedInPackageRepo, 'tests/Erasure/fixture.php'),
        /return null;/,
    );
    assert.deepEqual(
        syncStandards(optedInPackageRepo, { isCheck: true }).filter((message) =>
            message.includes('tests/Erasure'),
        ),
        [],
    );
});

test('a package that has not opted in to erasure gets a warning, not an error', () => {
    const dependencyFiles = { 'composer.json': alignedPackageManifest };
    const undecidedPackageRepo = makeRepo(
        { php: true, package: true },
        dependencyFiles,
    );
    const decidedPackageRepo = makeRepo(
        {
            php: true,
            package: true,
            erasure: false,
            erasureExemptReason: 'The package stores no personal data.',
        },
        dependencyFiles,
    );
    const appRepo = makeRepo({ php: true });

    for (const root of [undecidedPackageRepo, decidedPackageRepo, appRepo]) {
        syncStandards(root, { isCheck: false });
    }

    /** @param {string} root */
    const check = (root) => {
        /** @type {string[]} */
        const warnings = [];
        const errors = syncStandards(root, { isCheck: true, warnings });

        return { warnings, errors };
    };
    const undecided = check(undecidedPackageRepo);
    assert.equal(undecided.warnings.length, 1);
    assert.match(undecided.warnings[0], /"erasure": true/);
    assert.deepEqual(
        undecided.errors.filter((message) => message.includes('erasure')),
        [],
    );
    assert.deepEqual(check(decidedPackageRepo).warnings, []);
    assert.deepEqual(check(appRepo).warnings, []);
});

test('from 1.0 on, a package that has not opted in to erasure fails the check', () => {
    const changelog = (heading) =>
        `# Changelog\n\n## [Unreleased]\n\n${heading}\n\n- Initial release.\n`;
    const releasedRepo = makeRepo(
        { php: true, package: true },
        { 'CHANGELOG.md': changelog('## [1.0.0] - 2026-12-01') },
    );
    const betaRepo = makeRepo(
        { php: true, package: true },
        { 'CHANGELOG.md': changelog('## [1.0.0-beta.3] - 2026-11-20') },
    );
    const decidedReleasedRepo = makeRepo(
        { php: true, package: true, erasure: true },
        {
            'CHANGELOG.md': changelog('## [1.2.0] - 2026-12-01'),
            ...ERASURE_CI_FILES,
        },
    );

    for (const root of [releasedRepo, betaRepo, decidedReleasedRepo]) {
        syncStandards(root, { isCheck: false });
    }

    /** @param {string} root */
    const erasureErrors = (root) =>
        syncStandards(root, { isCheck: true }).filter((message) =>
            message.startsWith('erasure:'),
        );

    assert.equal(erasureErrors(releasedRepo).length, 1);
    assert.match(erasureErrors(releasedRepo)[0], /Required from 1\.0\.0 on/);
    assert.deepEqual(erasureErrors(betaRepo), []);
    assert.deepEqual(erasureErrors(decidedReleasedRepo), []);
});

test('erasure:false needs a written reason, and from 1.0 on the check fails without one', () => {
    const releasedChangelog =
        '# Changelog\n\n## [1.0.0] - 2026-12-01\n\n- Initial release.\n';
    const releasedFiles = {
        'CHANGELOG.md': releasedChangelog,
        'composer.json': alignedPackageManifest,
    };
    const unexplainedReleasedRepo = makeRepo(
        { php: true, package: true, erasure: false },
        releasedFiles,
    );
    const blankReasonReleasedRepo = makeRepo(
        {
            php: true,
            package: true,
            erasure: false,
            erasureExemptReason: '  ',
        },
        releasedFiles,
    );
    const explainedReleasedRepo = makeRepo(
        {
            php: true,
            package: true,
            erasure: false,
            erasureExemptReason: 'The package stores no personal data.',
        },
        releasedFiles,
    );
    const unexplainedBetaRepo = makeRepo(
        { php: true, package: true, erasure: false },
        { 'composer.json': alignedPackageManifest },
    );

    for (const root of [
        unexplainedReleasedRepo,
        blankReasonReleasedRepo,
        explainedReleasedRepo,
        unexplainedBetaRepo,
    ]) {
        syncStandards(root, { isCheck: false });
    }

    /** @param {string} root */
    const check = (root) => {
        /** @type {string[]} */
        const warnings = [];
        const errors = syncStandards(root, { isCheck: true, warnings }).filter(
            (message) => message.startsWith('erasure:'),
        );

        return { warnings, errors };
    };

    for (const root of [unexplainedReleasedRepo, blankReasonReleasedRepo]) {
        assert.equal(check(root).errors.length, 1);
        assert.match(check(root).errors[0], /erasureExemptReason/);
    }

    assert.deepEqual(check(explainedReleasedRepo), {
        warnings: [],
        errors: [],
    });
    assert.deepEqual(check(unexplainedBetaRepo).errors, []);
    assert.match(check(unexplainedBetaRepo).warnings[0], /erasureExemptReason/);
});

test('opting out of erasure removes the managed suite and keeps the fixture', () => {
    const root = makeRepo({ php: true, package: true, erasure: true });

    syncStandards(root, { isCheck: false });
    fs.writeFileSync(
        path.join(root, 'qiick-standards.json'),
        JSON.stringify({
            php: true,
            package: true,
            erasure: false,
            erasureExemptReason: 'The package stores no personal data.',
        }),
    );

    assert.ok(
        syncStandards(root, { isCheck: true }).some((message) =>
            message.includes('tests/Erasure/ErasureConformanceTest.php'),
        ),
    );

    syncStandards(root, { isCheck: false });

    assert.equal(
        fs.existsSync(
            path.join(root, 'tests/Erasure/ErasureConformanceTest.php'),
        ),
        false,
    );
    assert.equal(
        fs.existsSync(path.join(root, 'tests/Erasure/Support')),
        false,
    );
    assert.ok(fs.existsSync(path.join(root, 'tests/Erasure/fixture.php')));
    assert.deepEqual(
        syncStandards(root, { isCheck: true }).filter((message) =>
            message.includes('Erasure'),
        ),
        [],
    );
});

test('the repo-owned erasure fixture is written once and never overwritten', () => {
    const root = makeRepo(
        { php: true, package: true, erasure: true },
        {
            ...ERASURE_CI_FILES,
            'tests/Erasure/fixture.php':
                '<?php\n\ndeclare(strict_types=1);\n\nreturn new PackageErasureFixture();\n',
        },
    );

    syncStandards(root, { isCheck: false });

    assert.match(
        read(root, 'tests/Erasure/fixture.php'),
        /PackageErasureFixture/,
    );
    assert.deepEqual(
        syncStandards(root, { isCheck: true }).filter((message) =>
            message.includes('tests/Erasure'),
        ),
        [],
    );
});

test('non-kebab-case frontend names fail the check', () => {
    const root = makeRepo(
        { frontendRoots: ['resources/js'] },
        {
            'resources/js/components/user-menu.tsx': '',
            'resources/js/components/UserCard.tsx': '',
            'resources/js/Pages/home.tsx': '',
            'resources/js/types/global.d.ts': '',
        },
    );

    syncStandards(root, { isCheck: false });

    assert.deepEqual(syncStandards(root, { isCheck: true }).sort(), [
        'resources/js/Pages is not kebab-case (frontend files and directories are kebab-case on disk).',
        'resources/js/components/UserCard.tsx is not kebab-case (frontend files and directories are kebab-case on disk).',
    ]);
});

test('a repo without frontend roots has no file names checked, even in git', () => {
    const root = makeRepo({}, { 'README.md': '', 'docs/ARCHITECTURE.md': '' });

    spawnSync('git', ['init', '-q'], { cwd: root });
    syncStandards(root, { isCheck: false });

    assert.deepEqual(syncStandards(root, { isCheck: true }), []);
});

test('gitignored output under a frontend root is not checked', () => {
    const root = makeRepo(
        { frontendRoots: ['resources/js'] },
        {
            '.gitignore': '/resources/js/actions\n/graphify-out/\n',
            'resources/js/actions/App/UserController.ts': '',
            'resources/js/app.tsx': '',
        },
    );

    spawnSync('git', ['init', '-q'], { cwd: root });
    syncStandards(root, { isCheck: false });

    assert.deepEqual(syncStandards(root, { isCheck: true }), []);
});

test('Laravel UI apps get the theme-token check with a baseline of their own', () => {
    const app = makeRepo({ uiPreset: 'Teal', php: true });
    const nonUiPackage = makeRepo({ php: true });

    syncStandards(app, { isCheck: false });
    syncStandards(nonUiPackage, { isCheck: false });

    assert.ok(fs.existsSync(path.join(app, 'scripts/check-ui-tokens.mjs')));
    assert.match(
        read(app, 'scripts/ui-token-baseline.txt'),
        /Format: path:kind:token:count/,
    );
    assert.ok(
        !fs.existsSync(path.join(nonUiPackage, 'scripts/check-ui-tokens.mjs')),
    );
});

test('PHP repos get the backend conventions', () => {
    const laravelRepo = makeRepo({ php: true });
    const frontendOnlyRepo = makeRepo({});

    syncStandards(laravelRepo, { isCheck: false });
    syncStandards(frontendOnlyRepo, { isCheck: false });

    assert.match(read(laravelRepo, 'AGENTS.md'), /docs\/agents\/backend\.md/);
    assert.match(
        read(laravelRepo, 'AGENTS.md'),
        /docs\/agents\/conventions\.md/,
    );
    assert.match(
        read(laravelRepo, 'docs/agents/conventions.md'),
        /^## F14 Test fakes in `Testing`$/m,
    );
    assert.doesNotMatch(
        read(frontendOnlyRepo, 'AGENTS.md'),
        /docs\/agents\/(?:backend|conventions)\.md/,
    );
});

test('every repo gets the repository rules; adopting the conventions writes their starting files once', () => {
    const frontendOnlyRepo = makeRepo({});
    const packageRepo = makeRepo({ php: true, package: true, conventions: {} });
    const appRepo = makeRepo({ php: true, app: true, conventions: {} });

    for (const root of [frontendOnlyRepo, packageRepo, appRepo]) {
        syncStandards(root, { isCheck: false });
    }

    assert.match(
        read(frontendOnlyRepo, 'AGENTS.md'),
        /docs\/agents\/repository\.md/,
    );
    assert.match(
        read(packageRepo, 'docs/public-api.md'),
        /^## Deprecation policy$/m,
    );
    assert.ok(
        fs.existsSync(path.join(packageRepo, 'docs/security-checklist.md')),
    );
    assert.ok(!fs.existsSync(path.join(packageRepo, 'docs/beta-readiness.md')));
    assert.match(
        read(appRepo, 'docs/beta-readiness.md'),
        /^## 7\. Shared qiick packages$/m,
    );
    assert.match(
        read(appRepo, 'docs/runbooks/secrets.md'),
        /^## After a leak$/m,
    );
    assert.match(
        read(appRepo, 'docs/runbooks/backup.md'),
        /^## Restore drills$/m,
    );
    assert.match(read(appRepo, 'docs/runbooks/deploy.md'), /^## Rollback$/m);
    assert.match(
        read(appRepo, 'docs/runbooks/incident.md'),
        /^## After the incident$/m,
    );
    assert.match(read(appRepo, 'docs/privacy.md'), /^## Telemetry$/m);
    assert.match(
        read(appRepo, 'docs/asvs.md'),
        /^# OWASP ASVS 5\.0 Level 2 assessment$/m,
    );
    assert.ok(!fs.existsSync(path.join(packageRepo, 'docs/asvs.md')));
    assert.ok(!fs.existsSync(path.join(packageRepo, 'docs/runbooks')));
    assert.match(
        read(packageRepo, 'tests/Feature/ForeignKeyIndexTest.php'),
        /foreignKeysWithoutIndex\(\)/,
    );
    assert.ok(
        !fs.existsSync(
            path.join(appRepo, 'tests/Feature/ForeignKeyIndexTest.php'),
        ),
    );
    assert.match(
        read(frontendOnlyRepo, 'AGENTS.md'),
        /^## Security, data and operations$/m,
    );
    assert.deepEqual(fs.readdirSync(path.join(frontendOnlyRepo, 'docs')), [
        'agents',
    ]);
});

test('the fleet convention checks run only in a repo that adopted them', () => {
    const files = {
        'composer.json': JSON.stringify({ name: 'qiick/laravel-demo' }),
        'config/demo.php': "<?php return ['timeout' => env('TIMEOUT')];",
    };
    const conventionErrors = (config) => {
        const root = makeRepo(config, files);

        syncStandards(root, { isCheck: false });

        return syncStandards(root, { isCheck: true }).filter((message) =>
            message.startsWith('conventions'),
        );
    };

    assert.deepEqual(conventionErrors({ php: true, package: true }), []);
    assert.match(
        conventionErrors({ php: true, package: true, conventions: {} }).join(
            '\n',
        ),
        /F7 .*env\('TIMEOUT'\) does not start with DEMO_/,
    );
});

test('Composer packages get the dependency rules and documentation template', () => {
    const packageRoot = makeRepo(
        { package: true },
        { '.github/workflows/ci.yml': packageMatrixWorkflow },
    );

    syncStandards(packageRoot, { isCheck: false });

    assert.match(
        read(packageRoot, 'AGENTS.md'),
        /docs\/agents\/dependencies\.md/,
    );
    assert.ok(
        fs.existsSync(path.join(packageRoot, 'docs/agents/dependencies.md')),
    );
    assert.match(
        read(packageRoot, 'docs/dependencies.md'),
        /^\| Dependency \| Version constraint \|/m,
    );
    fs.unlinkSync(path.join(packageRoot, 'docs/dependencies.md'));
    assert.match(
        syncStandards(packageRoot, { isCheck: true }).join('\n'),
        /docs\/dependencies\.md is missing/,
    );

    const applicationRoot = makeRepo({});

    syncStandards(applicationRoot, { isCheck: false });

    assert.equal(
        fs.existsSync(path.join(applicationRoot, 'docs/dependencies.md')),
        false,
    );
});

test('package drift keeps the register mandatory and reports baseline ranges as warnings', () => {
    const packageRoot = makeRepo(
        { package: true },
        {
            '.github/workflows/ci.yml': packageMatrixWorkflow,
            'composer.json': JSON.stringify({
                require: {
                    php: '^8.3',
                    'qiick/laravel-example': '^1.0',
                },
                'require-dev': { 'pestphp/pest': '^3.0' },
            }),
            'docs/dependencies.md': [
                '# Dependency register',
                '',
                '| Dependency | Version constraint |',
                '| ---------- | ------------------ |',
                '| `php` | `^8.3` |',
                '| `qiick/laravel-example` | `^1.0` |',
                '',
            ].join('\n'),
        },
    );

    syncStandards(packageRoot, { isCheck: false });

    const warnings = [];
    assert.deepEqual(
        syncStandards(packageRoot, { isCheck: true, warnings }),
        [],
    );
    assert.ok(
        warnings.includes(
            'dependency baseline [REPORT]: composer.json [php] expected require ^8.4 | actual require "^8.3"',
        ),
    );
    assert.ok(
        warnings.includes(
            'dependency baseline [REPORT]: composer.json [pestphp/pest] expected require-dev ^4.0 | actual require-dev "^3.0"',
        ),
    );

    fs.writeFileSync(
        path.join(packageRoot, 'docs/dependencies.md'),
        [
            '# Dependency register',
            '',
            '| Dependency | Version constraint |',
            '| ---------- | ------------------ |',
            '| `php` | `^8.3` |',
            '',
        ].join('\n'),
    );

    const errors = syncStandards(packageRoot, { isCheck: true });

    assert.equal(errors.length, 1);
    assert.match(
        errors[0],
        /"qiick\/laravel-example" in composer\.json "require" is missing from docs\/dependencies\.md/,
    );
    assert.doesNotMatch(errors.join('\n'), /pestphp\/pest/);
});

test('apps get the stack rules and every repo points at the new-product guide', () => {
    const app = makeRepo({ app: true });
    const library = makeRepo({});

    syncStandards(app, { isCheck: false });
    syncStandards(library, { isCheck: false });

    assert.match(read(app, 'AGENTS.md'), /^## Stack$/m);
    assert.doesNotMatch(read(library, 'AGENTS.md'), /^## Stack$/m);
    assert.match(read(library, 'AGENTS.md'), /docs\/new-product\.md/);
});

test('the agent files point to complete rule pages without inlining task-specific detail', () => {
    const repo = makeRepo(
        { php: true, uiPreset: 'Teal', app: true },
        { 'standards/third-party-origins.json': '{"origins":{}}' },
    );

    syncStandards(repo, { isCheck: false });

    const agents = read(repo, 'AGENTS.md');
    const codeDetails = read(repo, 'docs/agents/code.md');

    assert.doesNotMatch(agents, /Architecture: five layers|Role suffixes/);
    assert.match(agents, /Interfaces end in `Contract`/);
    assert.match(
        agents,
        /Add a regression test that fails without each behaviour change/,
    );
    assert.match(agents, /absolute local paths/);
    assert.match(
        agents,
        /ui\.md\) before changing UI layouts, controls, themes, icons or registry components/,
    );
    assert.match(
        agents,
        /Read \[docs\/agents\/code\.md\]\(docs\/agents\/code\.md\) before writing, reviewing, scaffolding or refactoring code/,
    );
    assert.ok(Buffer.byteLength(agents) < 10_000);
    assert.match(codeDetails, /^## Role suffixes$/m);
    assert.match(codeDetails, /^## Architecture: five layers$/m);
    assert.doesNotMatch(codeDetails, /qiick-standards:detail/);
    const cursorCode = read(repo, '.cursor/rules/code-craftsmanship.mdc');

    assert.doesNotMatch(cursorCode, /qiick-standards:detail/);
    // Cursor sends this file with every request, so the on-demand topics stay out of it.
    assert.match(cursorCode, /^## Role suffixes$/m);
    assert.doesNotMatch(cursorCode, /^#+ F\d+ /m);
    assert.match(cursorCode, /`docs\/agents\/` page that `AGENTS\.md` names/);
    assert.match(
        agents,
        /docs\/agents\/supply-chain\.md\) before changing a release tag/,
    );
    assert.deepEqual(syncStandards(repo, { isCheck: true }), []);
});

test('standards drift requires every product to document its browser origins', () => {
    const root = makeRepo(
        { app: true, frontendRoots: ['frontend'] },
        {
            'frontend/index.tsx':
                '<iframe src="https://embed.example/frame" />',
        },
    );

    syncStandards(root, { isCheck: false });

    assert.ok(
        fs.existsSync(path.join(root, 'scripts/check-browser-origins.mjs')),
    );
    assert.match(
        syncStandards(root, { isCheck: true }).join('\n'),
        /F47 browser origins: Add standards\/third-party-origins.json/,
    );

    const allowlistPath = path.join(root, 'standards/third-party-origins.json');
    fs.mkdirSync(path.dirname(allowlistPath));
    fs.writeFileSync(allowlistPath, '{"origins":{}}');

    assert.match(
        syncStandards(root, { isCheck: true }).join('\n'),
        /F47 browser origins: frontend\/index.tsx:1: https:\/\/embed.example/,
    );

    fs.writeFileSync(
        allowlistPath,
        '{"origins":{"https://embed.example":"A documented embedded view."}}',
    );

    assert.deepEqual(syncStandards(root, { isCheck: true }), []);
});

test('Vite+ apps get the shared Oxlint configs, ESLint repos the ESLint one', () => {
    const viteApp = makeRepo({ php: true, oxlint: true });
    const eslintRepo = makeRepo({ php: true, eslint: true });

    syncStandards(viteApp, { isCheck: false });
    syncStandards(eslintRepo, { isCheck: false });

    assert.match(
        read(viteApp, '.oxlintrc.standards.json'),
        /"no-restricted-imports"/,
    );
    assert.match(read(viteApp, '.oxlintrc.i18n.json'), /eslint-plugin-i18next/);
    assert.match(
        read(viteApp, 'scripts/check-i18n-plurals.mjs'),
        /Intl\.PluralRules/,
    );
    assert.equal(
        fs.existsSync(path.join(viteApp, 'qiick-standards.eslint.js')),
        false,
    );
    assert.equal(
        fs.existsSync(path.join(eslintRepo, '.oxlintrc.standards.json')),
        false,
    );
    assert.deepEqual(syncStandards(viteApp, { isCheck: true }), []);
});

test('Oxlint and ESLint ratchet the same rules with the same size limits', () => {
    const oxlintRules = JSON.parse(
        fs.readFileSync(
            new URL(
                '../standards/oxlint/oxlintrc.standards.json',
                import.meta.url,
            ),
            'utf8',
        ),
    ).rules;
    const eslintRules = Object.assign(
        {},
        ...qiickRatchetedRules(['**/*.ts']).map((config) => config.rules),
    );

    // Boolean prefixes are type-aware: ESLint only, until Oxlint has an equivalent.
    assert.deepEqual(
        Object.keys(oxlintRules),
        qiickRatchetedRuleIds.filter(
            (ruleId) => ruleId !== '@typescript-eslint/naming-convention',
        ),
    );

    for (const [ruleId, max] of [
        ['max-lines', 600],
        ['max-lines-per-function', 300],
    ]) {
        const sizeOptions = { max, skipBlankLines: true, skipComments: true };

        assert.deepEqual(oxlintRules[ruleId], ['warn', sizeOptions]);
        assert.deepEqual(eslintRules[ruleId][1], sizeOptions);
    }
});

/** A catalogue with one plain pattern and one with variants, for the `patterns` tests. */
const testCatalogue = {
    'sidebar-nav': {
        title: 'Sidebar navigation',
        page: 'docs/optional/sidebar-nav.md',
    },
    'grouped-tabs': {
        title: 'Grouped view tabs',
        page: 'docs/optional/grouped-tabs.md',
        variants: ['sub-menu', 'two-rows'],
    },
};

test('adopted optional patterns are named in the UI rules', () => {
    const root = makeRepo({
        uiPreset: 'Blue',
        patterns: ['sidebar-nav', 'grouped-tabs:two-rows'],
    });

    syncStandards(root, { isCheck: false, catalogue: testCatalogue });

    assert.deepEqual(
        syncStandards(root, { isCheck: true, catalogue: testCatalogue }),
        [],
    );
    assert.match(
        read(root, 'docs/agents/ui.md'),
        /Optional patterns adopted in this repo: \[sidebar-nav\]\(.+sidebar-nav\.md\), \[grouped-tabs \(two-rows\)\]/,
    );
    assert.match(
        read(root, 'docs/agents/ui.md'),
        /\| Grouped view tabs +\| `grouped-tabs:sub-menu`, `grouped-tabs:two-rows` +\|/,
    );
});

test('a UI repo without patterns says it adopted none', () => {
    const root = makeRepo({ uiPreset: 'Teal' });

    syncStandards(root, { isCheck: false, catalogue: testCatalogue });

    assert.match(
        read(root, 'docs/agents/ui.md'),
        /Optional patterns adopted in this repo: none\./,
    );
});

test('resumable upload adoption requires the queue in registry drift coverage', () => {
    const config = { uiPreset: 'Teal', patterns: ['resumable-upload'] };
    const incomplete = makeRepo(config);
    const complete = makeRepo({ ...config, requiredItems: ['upload-queue'] });

    assert.match(
        syncStandards(incomplete, { isCheck: true }).join('\n'),
        /pattern "resumable-upload" needs "upload-queue" in "requiredItems"/,
    );
    syncStandards(complete, { isCheck: false });
    assert.deepEqual(syncStandards(complete, { isCheck: true }), []);
});

test('outbound webhook adoption requires the list, confirmation and one-time secret in drift coverage', () => {
    const config = { uiPreset: 'Teal', patterns: ['outbound-webhooks'] };
    const requiredItems = [
        'webhook-endpoints',
        'secret-once-dialog',
        'confirm-destructive-dialog',
        'filter-bar',
        'page-empty-state',
    ];

    for (const omittedItem of requiredItems) {
        const incomplete = makeRepo({
            ...config,
            requiredItems: requiredItems.filter((item) => item !== omittedItem),
        });

        assert.ok(
            syncStandards(incomplete, { isCheck: true }).includes(
                `qiick-standards.json: pattern "outbound-webhooks" needs "${omittedItem}" in "requiredItems".`,
            ),
        );
    }

    const complete = makeRepo({ ...config, requiredItems });

    syncStandards(complete, { isCheck: false });
    assert.deepEqual(syncStandards(complete, { isCheck: true }), []);
});

test('a formerly optional core pattern remains valid in older product configs', () => {
    const root = makeRepo({
        uiPreset: 'Teal',
        patterns: ['date-picker', 'command-palette', 'keyboard-shortcuts'],
    });

    syncStandards(root, { isCheck: false });

    assert.deepEqual(syncStandards(root, { isCheck: true }), []);
    const uiRules = read(root, 'docs/agents/ui.md');
    assert.match(uiRules, /Optional patterns adopted in this repo: none\./);
    assert.doesNotMatch(uiRules, /\| `date-picker` \|/);
    assert.match(uiRules, /docs\/command-palette\.md/);
    assert.match(uiRules, /docs\/keyboard-shortcuts\.md/);
    assert.doesNotMatch(
        uiRules,
        /\| `(?:command-palette|keyboard-shortcuts)` \|/,
    );
});

test('unknown patterns and missing variants fail the sync and the check', () => {
    const root = makeRepo({
        uiPreset: 'Teal',
        patterns: ['sidebar-search', 'grouped-tabs', 'sidebar-nav:big'],
    });
    const errors = syncStandards(root, {
        isCheck: true,
        catalogue: testCatalogue,
    });

    assert.equal(errors.length, 3);
    assert.match(errors[0], /"sidebar-search" is not an optional pattern/);
    assert.match(errors[1], /"grouped-tabs" needs one of its variants/);
    assert.match(errors[2], /"sidebar-nav" has no variants/);
    assert.throws(
        () => syncStandards(root, { isCheck: false, catalogue: testCatalogue }),
        /is not an optional pattern/,
    );
});

test('the agent files direct codebase work to the graphify rules', () => {
    const root = makeRepo({});

    syncStandards(root, { isCheck: false });

    const agents = read(root, 'AGENTS.md');
    const graphifyRules = read(root, 'docs/agents/graphify.md');

    assert.match(
        agents,
        /graphify\.md\) before answering codebase or architecture questions, editing code/,
    );
    assert.match(graphifyRules, /graphify query/);
    assert.match(graphifyRules, /graphify update \./);
    assert.match(graphifyRules, /AST-only, no API cost/);
    assert.match(
        graphifyRules,
        /`graphify-out\/` is local and never committed/,
    );
    assert.match(graphifyRules, /graphify hook install/);
    assert.match(
        graphifyRules,
        /merge-driver line that command writes to `\.gitattributes` must not be committed/,
    );
    assert.deepEqual(syncStandards(root, { isCheck: true }), []);
});

test('a repo without graphify-out/ in .gitignore fails the check', () => {
    const root = makeRepo({}, { '.gitignore': 'node_modules/\n' });

    spawnSync('git', ['init', '-q'], { cwd: root });
    syncStandards(root, { isCheck: false });

    const errors = syncStandards(root, { isCheck: true });

    assert.equal(errors.length, 1);
    assert.match(errors[0], /\.gitignore must ignore graphify-out\//);
});

test('a tracked graphify-out/ path fails the check', () => {
    const root = makeRepo(
        {},
        {
            '.gitignore': '/graphify-out/\n',
            'graphify-out/graph.json': '{}\n',
        },
    );

    spawnSync('git', ['init', '-q'], { cwd: root });
    // Force-add despite gitignore: simulates a committed graph.
    spawnSync('git', ['add', '-f', 'graphify-out/graph.json'], { cwd: root });
    syncStandards(root, { isCheck: false });

    const errors = syncStandards(root, { isCheck: true });

    assert.equal(errors.length, 1);
    assert.match(errors[0], /tracked graphify-out path/);
});

test('a committed merge=graphify line in .gitattributes fails the check', () => {
    const root = makeRepo(
        {},
        {
            '.gitignore': '/graphify-out/\n',
            '.gitattributes': 'graphify-out/** merge=graphify\n',
        },
    );

    spawnSync('git', ['init', '-q'], { cwd: root });
    syncStandards(root, { isCheck: false });

    const errors = syncStandards(root, { isCheck: true });

    assert.equal(errors.length, 1);
    assert.match(errors[0], /\.gitattributes must not contain merge=graphify/);
});

test('a package without opt-in is not required to consume the shared matrix', () => {
    const root = makeRepo(
        { ref: 'develop', php: true },
        {
            '.github/workflows/ci.yml': `
name: CI
jobs:
  tests:
    strategy:
      matrix:
        php: ['8.3']
`,
        },
    );

    syncStandards(root, { isCheck: false });

    const errors = syncStandards(root, { isCheck: true }).filter((message) =>
        message.startsWith('package matrix:'),
    );

    assert.deepEqual(errors, []);
});

test('a package:true repo without the shared matrix fails the check', () => {
    const root = makeRepo(
        { ref: 'develop', php: true, package: true },
        {
            '.github/workflows/ci.yml': `
name: CI
jobs:
  tests:
    strategy:
      matrix:
        php: ['8.3']
`,
        },
    );

    syncStandards(root, { isCheck: false });

    const errors = syncStandards(root, { isCheck: true }).filter((message) =>
        message.startsWith('package matrix:'),
    );

    assert.ok(errors.length >= 1);
    assert.match(errors.join('\n'), /package-matrix\.yml/);
});

test('a package:true repo that consumes the shared matrix passes that check', () => {
    const root = makeRepo(
        { ref: 'develop', php: true, package: true },
        {
            '.github/workflows/ci.yml': packageMatrixWorkflow,
        },
    );

    syncStandards(root, { isCheck: false });

    const errors = syncStandards(root, { isCheck: true }).filter((message) =>
        message.startsWith('package matrix:'),
    );

    assert.deepEqual(errors, []);
});

test('PHP apps get the users email trait; packages do not', () => {
    const appRepo = makeRepo({ php: true, app: true });
    const packageRepo = makeRepo({ php: true, package: true });

    for (const root of [appRepo, packageRepo]) {
        syncStandards(root, { isCheck: false });
    }

    assert.match(
        read(appRepo, 'app/Traits/NormalisesUserEmailTrait.php'),
        /trait NormalisesUserEmailTrait/,
    );
    assert.equal(
        fs.existsSync(
            path.join(packageRepo, 'app/Traits/NormalisesUserEmailTrait.php'),
        ),
        false,
    );
});
