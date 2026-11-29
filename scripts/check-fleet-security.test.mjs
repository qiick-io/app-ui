import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
    checkSecurityTxt,
    findFleetSecurityViolations,
} from '../standards/scripts/check-fleet-security.mjs';

const repository = 'qiick-io/example';
const policyPath = 'SECURITY.md';
const now = new Date('2026-11-27T00:00:00Z');
const validExpiry = '2027-11-27T00:00:00Z';
const validText = `Contact: https://github.com/${repository}/security/advisories/new
Expires: ${validExpiry}
Preferred-Languages: en, it
Policy: https://github.com/${repository}/blob/HEAD/${policyPath}
`;

test('F31 accepts a valid policy and warns inclusively at 30 days', () => {
    assert.deepEqual(checkSecurityTxt(validText, repository, policyPath, now), {
        errors: [],
        warnings: [],
    });

    const renewing = validText.replace(validExpiry, '2026-12-27T00:00:00Z');
    const result = checkSecurityTxt(renewing, repository, policyPath, now);

    assert.deepEqual(result.errors, []);
    assert.match(result.warnings[0], /expires on 2026-12-27/);
});

test('F31 rejects missing or duplicate fields, impossible dates and expiry outside the window', () => {
    const invalidTexts = [
        validText.replace('en, it', 'en'),
        validText.replace('/example/security', '/other/security'),
        validText.replace('Policy: ', '# Policy: '),
        validText + `Expires: ${validExpiry}\n`,
        ...[
            '2027-02-30T00:00:00Z',
            '2026-11-27T00:00:00Z',
            '2027-11-27T00:00:01Z',
        ].map((expiry) => validText.replace(validExpiry, expiry)),
    ];

    for (const contents of invalidTexts) {
        assert.equal(
            checkSecurityTxt(contents, repository, policyPath, now).errors
                .length,
            1,
        );
    }
});

test('F31 checks private marketing sites against the shared public policy', (context) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'qiick-site-security-'));
    context.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const securityTxt = 'public/.well-known/security.txt';
    fs.mkdirSync(path.join(root, 'public/.well-known'), { recursive: true });
    fs.writeFileSync(
        path.join(root, securityTxt),
        validText
            .replaceAll(repository, 'qiick-io/app-ui')
            .replace('HEAD/SECURITY.md', 'develop/SECURITY.md#websites'),
    );

    assert.deepEqual(
        findFleetSecurityViolations(
            root,
            {
                repository: 'LucaGiardi20/qiick-website',
                securityTxt,
            },
            now,
        ),
        { errors: [], warnings: [] },
    );
});

test('F32 and F33 apply only to public fleet callers and check release attestations together', (context) => {
    const root = fs.mkdtempSync(
        path.join(os.tmpdir(), 'qiick-fleet-security-'),
    );
    context.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const workflows = path.join(root, '.github/workflows');
    fs.mkdirSync(workflows, { recursive: true });
    const checkPublicFleet = () =>
        findFleetSecurityViolations(
            root,
            { repository, isPublicFleet: true },
            now,
        ).errors;

    assert.deepEqual(findFleetSecurityViolations(root, { repository }, now), {
        errors: [],
        warnings: [],
    });
    assert.deepEqual(
        checkPublicFleet().map((error) => error.slice(0, 3)),
        ['F32', 'F32', 'F33'],
    );

    fs.writeFileSync(
        path.join(root, 'README.md'),
        `https://api.scorecard.dev/projects/github.com/${repository}/badge`,
    );
    fs.writeFileSync(
        path.join(workflows, 'security.yml'),
        `on:
  push:
    branches: [develop]
  schedule:
    - cron: '17 5 * * 1'
jobs:
  codeql:
    uses: qiick-io/app-ui/.github/workflows/codeql.yml@${'a'.repeat(40)} # immutable
  scorecard:
    uses: ./.github/workflows/scorecard.yml
`,
    );
    const releaseWorkflow = path.join(workflows, 'security-release.yml');
    const release = `on:
  release:
    types: [published]
jobs:
  sbom:
    uses: ./.github/workflows/release-sbom.yml
  publish:
    steps:
      - uses: actions/attest-build-provenance@${'a'.repeat(40)}
`;
    fs.writeFileSync(releaseWorkflow, release);
    assert.match(checkPublicFleet()[0], /^F33: attest/);
    fs.writeFileSync(
        releaseWorkflow,
        release + `      - uses: actions/attest-sbom@${'a'.repeat(40)}\n`,
    );
    assert.deepEqual(checkPublicFleet(), []);

    const scannerPath = path.join(workflows, 'security.yml');
    fs.writeFileSync(
        scannerPath,
        fs
            .readFileSync(scannerPath, 'utf8')
            .replace('branches: [develop]', "branches:\n      - 'develop'"),
    );
    fs.writeFileSync(
        releaseWorkflow,
        fs
            .readFileSync(releaseWorkflow, 'utf8')
            .replace('types: [published]', 'types:\n      - published'),
    );
    assert.deepEqual(checkPublicFleet(), []);
});

test('every attestation check of release-sbom.yml and F36 names the reusable signer workflow', () => {
    const signer = '--signer-workflow';
    const signerWorkflow = 'qiick-io/app-ui/.github/workflows/release-sbom.yml';
    const workflow = fs.readFileSync(
        new URL('../.github/workflows/release-sbom.yml', import.meta.url),
        'utf8',
    );
    const operatorExamples = fs
        .readFileSync(
            new URL('../standards/rules/operations.md', import.meta.url),
            'utf8',
        )
        .split('## F36 ')[1]
        .split('## F37 ')[0];
    // A downstream caller's certificate names app-ui's workflow; `--repo` alone rejects it.
    const verifyCommands = (text) =>
        text.replace(/\\\n\s*/g, ' ').match(/gh attestation verify [^\n]*/g) ??
        [];

    assert.match(workflow, new RegExp(`SIGNER_WORKFLOW: ${signerWorkflow}`));
    assert.ok(verifyCommands(workflow).length >= 2);
    assert.ok(verifyCommands(operatorExamples).length >= 2);

    for (const command of [
        ...verifyCommands(workflow),
        ...verifyCommands(operatorExamples),
    ]) {
        assert.ok(command.includes(signer), command);
    }
});
