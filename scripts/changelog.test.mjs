import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
    checkChangelog,
    releaseChangelog,
} from '../standards/scripts/changelog.mjs';

const REPOSITORY = 'https://github.com/qiick-io/demo';
const CHANGELOG = `# Changelog

## [Unreleased]

### Fixed

- Old fix.

### Added

- Old feature.

### Fixed

- Second old fix.

## [1.0.0] - 2026-11-01

### Added

- First release.

[Unreleased]: ${REPOSITORY}/compare/v1.0.0...HEAD
[1.0.0]: ${REPOSITORY}/releases/tag/v1.0.0
`;

/**
 * A repo root with a changelog and fragments, removed after the test.
 * @param {import('node:test').TestContext} context
 * @param {Record<string, string>} fragments
 * @param {string} [changelog]
 */
function createRepository(context, fragments, changelog = CHANGELOG) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'changelog-'));
    context.after(() => fs.rmSync(root, { recursive: true }));
    fs.mkdirSync(path.join(root, 'changelog.d'));
    fs.writeFileSync(path.join(root, 'CHANGELOG.md'), changelog);

    for (const [name, content] of Object.entries({
        'README.md': '# Changelog fragments\n',
        ...fragments,
    })) {
        fs.writeFileSync(path.join(root, 'changelog.d', name), content);
    }

    return root;
}

/** @param {string} root */
const readChangelog = (root) =>
    fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');

const FRAGMENTS = {
    '12-new-feature.md':
        '### Upgrade notes\n\n- Run `echo $1`.\n\n### Added\n\n- New feature.\n    - Detail.\n',
    '7.md': '### Security\r\n\r\n- New guard.\r\n',
};

test('a release folds the fragments and [Unreleased] in the fixed section order', (context) => {
    const root = createRepository(context, FRAGMENTS);

    releaseChangelog(root, '1.1.0', { date: '2026-12-23' });

    assert.equal(
        readChangelog(root),
        `# Changelog

## [Unreleased]

## [1.1.0] - 2026-12-23

### Added

- Old feature.

- New feature.
    - Detail.

### Fixed

- Old fix.

- Second old fix.

### Security

- New guard.

### Upgrade notes

- Run \`echo $1\`.

## [1.0.0] - 2026-11-01

### Added

- First release.

[Unreleased]: ${REPOSITORY}/compare/v1.1.0...HEAD
[1.1.0]: ${REPOSITORY}/compare/v1.0.0...v1.1.0
[1.0.0]: ${REPOSITORY}/releases/tag/v1.0.0
`,
    );
    assert.deepEqual(fs.readdirSync(path.join(root, 'changelog.d')), [
        'README.md',
    ]);
});

test('a dry run returns the section and changes nothing', (context) => {
    const root = createRepository(context, FRAGMENTS);

    assert.match(
        releaseChangelog(root, '1.1.0', { isDryRun: true }),
        /^## \[1\.1\.0\] - \d{4}-\d{2}-\d{2}\n\n### Added\n/,
    );
    assert.equal(readChangelog(root), CHANGELOG);
    assert.equal(fs.readdirSync(path.join(root, 'changelog.d')).length, 3);
});

test('older [Unreleased] headings survive, before the Upgrade notes', (context) => {
    const root = createRepository(
        context,
        FRAGMENTS,
        CHANGELOG.replace(
            '### Fixed\n\n- Old fix.',
            '### Behaviour changes\n\n- Old behaviour.\n\n### Fixed\n\n- Old fix.',
        ),
    );
    const section = releaseChangelog(root, '1.1.0');

    assert.deepEqual(section.match(/^### .+$/gm), [
        '### Added',
        '### Fixed',
        '### Security',
        '### Behaviour changes',
        '### Upgrade notes',
    ]);
    assert.match(section, /### Behaviour changes\n\n- Old behaviour\.\n/);
});

test('a first release links to its tag', (context) => {
    const root = createRepository(
        context,
        FRAGMENTS,
        `# Changelog\n\n## [Unreleased]\n\n[Unreleased]: ${REPOSITORY}/compare/main...develop\n`,
    );

    releaseChangelog(root, '1.0.0-rc.1');

    assert.ok(
        readChangelog(root).endsWith(
            `\n\n[Unreleased]: ${REPOSITORY}/compare/v1.0.0-rc.1...develop\n[1.0.0-rc.1]: ${REPOSITORY}/releases/tag/v1.0.0-rc.1\n`,
        ),
    );
});

test('a release that would lose or repeat entries stops before writing', (context) => {
    /** @type {[Record<string, string>, string, RegExp][]} */
    const cases = [
        [{ '1.md': '### Improved\n\n- Entry.\n' }, '1.1.0', /unknown section/],
        [{ '1.md': '- Entry.\n' }, '1.1.0', /not under a/],
        [{ '1.md': '### Added\n' }, '1.1.0', /is empty/],
        [{ '1.md': '' }, '1.1.0', /is empty/],
        [{ '1.md': '### Added\n\n- A.\n\n## [9.9.9]\n' }, '1.1.0', /version/],
        [{ 'My_Change.txt': '### Added\n\n- A.\n' }, '1.1.0', /name it/],
        [FRAGMENTS, '1.0.0', /already has/],
        [FRAGMENTS, 'v1.1.0', /not a version/],
    ];

    for (const [fragments, version, message] of cases) {
        const root = createRepository(context, fragments);

        assert.throws(() => releaseChangelog(root, version), message);
        assert.equal(readChangelog(root), CHANGELOG);
    }
});

test('the check refuses new [Unreleased] entries and accepts a release', (context) => {
    const root = createRepository(context, FRAGMENTS);
    /** @param {string[]} gitArguments */
    const git = (...gitArguments) =>
        execFileSync('git', gitArguments, { cwd: root, stdio: 'ignore' });

    git('init');
    git('add', '.');
    git(
        '-c',
        'user.name=changelog-test',
        '-c',
        'user.email=changelog-test@example.test',
        '-c',
        'commit.gpgsign=false',
        'commit',
        '--no-verify',
        '-m',
        'base',
    );

    assert.deepEqual(checkChangelog(root, 'HEAD'), []);

    // A new line, and a copy of an existing one.
    for (const addedLine of ['- Sneaked in.', '- Old fix.']) {
        fs.writeFileSync(
            path.join(root, 'CHANGELOG.md'),
            CHANGELOG.replace('- Old fix.', `- Old fix.\n${addedLine}`),
        );
        const errors = checkChangelog(root, 'HEAD');
        assert.equal(errors.length, 1);
        assert.ok(errors[0].endsWith(`\n${addedLine}`));
    }

    fs.writeFileSync(
        path.join(root, 'CHANGELOG.md'),
        CHANGELOG.replace('- Old fix.', '- Corrected fix.'),
    );
    assert.deepEqual(checkChangelog(root, 'HEAD'), []);

    fs.writeFileSync(path.join(root, 'CHANGELOG.md'), CHANGELOG);
    releaseChangelog(root, '1.1.0');
    assert.deepEqual(checkChangelog(root, 'HEAD'), []);

    assert.throws(() => checkChangelog(root, 'missing-ref'));
});
