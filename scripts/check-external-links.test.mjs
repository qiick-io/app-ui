import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = path.join(root, 'scripts/check-external-links.mjs');

/**
 * @param {Record<string, string>} files
 */
function runAgainstFiles(files) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'external-links-'));

    for (const [name, source] of Object.entries(files)) {
        fs.writeFileSync(path.join(directory, name), source);
    }

    return spawnSync(process.execPath, [script, directory], {
        encoding: 'utf8',
    });
}

describe('check-external-links', () => {
    it('passes compliant anchors and ignores comments', () => {
        const result = runAgainstFiles({
            'ok.tsx': `
                // <a href="/x" target="_blank">commented</a>
                <a href="/x" target="_blank" rel="noopener noreferrer">ok</a>
                <a href="/y" target={"_blank"} rel={"noopener noreferrer"}>ok</a>
            `,
        });

        assert.equal(result.status, 0, result.stderr);
    });

    it('fails each noncompliant blank target in the same file', () => {
        const result = runAgainstFiles({
            'bad.tsx': `
                <a href="/ok" target="_blank" rel="noopener noreferrer">ok</a>
                <a href="/bad" target="_blank" rel="noreferrer">bad</a>
                <a href="/worse" target="_blank">worse</a>
            `,
        });

        assert.equal(result.status, 1);
        assert.match(result.stderr, /bad\.tsx:3/);
        assert.match(result.stderr, /bad\.tsx:4/);
    });

    it('ignores example JSX inside strings and data-target / data-rel', () => {
        const result = runAgainstFiles({
            'examples.tsx': `
                const docs = '<a href="/x" target="_blank">example</a>';
                <div data-target="_blank" data-rel="noopener noreferrer" />
                <a href="/ok" target="_blank" rel="noopener noreferrer">ok</a>
            `,
        });

        assert.equal(result.status, 0, result.stderr);
    });

    it('flags a blank target after an arrow-function prop and rejects data-rel as rel', () => {
        const result = runAgainstFiles({
            'arrow.tsx': `
                <a onClick={() => doSomething()} href="/bad" target="_blank">bad</a>
                <a href="/worse" target="_blank" data-rel="noopener noreferrer">worse</a>
            `,
        });

        assert.equal(result.status, 1);
        assert.match(result.stderr, /arrow\.tsx:2/);
        assert.match(result.stderr, /arrow\.tsx:3/);
    });

    it('ignores target=_blank text inside unrelated props and still requires a real rel', () => {
        const falsePositive = runAgainstFiles({
            'title-only.tsx': `
                <button title={'Example target="_blank"'}>ok</button>
            `,
        });
        const stillMissingRel = runAgainstFiles({
            'fake-rel.tsx': `
                <a href="/bad" target="_blank" title={'Example rel="noopener noreferrer"'}>bad</a>
            `,
        });

        assert.equal(falsePositive.status, 0, falsePositive.stderr);
        assert.equal(stillMissingRel.status, 1);
        assert.match(stillMissingRel.stderr, /fake-rel\.tsx:2/);
    });

    it('flags blank-target anchors nested in a prop or after a quoted brace', () => {
        const nested = runAgainstFiles({
            'nested.tsx': `
                <Row action={<a href="/docs" target="_blank">Docs</a>} />
            `,
        });
        const quotedBrace = runAgainstFiles({
            'brace.tsx': `
                <a title={'{'} target="_blank">Docs</a>
            `,
        });

        assert.equal(nested.status, 1, nested.stderr);
        assert.match(nested.stderr, /nested\.tsx:/);
        assert.equal(quotedBrace.status, 1, quotedBrace.stderr);
        assert.match(quotedBrace.stderr, /brace\.tsx:/);
    });
});
