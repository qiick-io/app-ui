import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = path.join(root, 'scripts/check-sentence-case.mjs');

/**
 * @param {unknown} locale
 * @param {string[]} [extraArguments]
 */
function runAgainstLocale(locale, extraArguments = []) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sentence-case-'));
    const localePath = path.join(directory, 'en.json');
    fs.writeFileSync(localePath, JSON.stringify(locale));

    return spawnSync(
        process.execPath,
        [script, localePath, ...extraArguments],
        {
            encoding: 'utf8',
        },
    );
}

describe('check-sentence-case', () => {
    it('passes sentence case and allow-listed proper nouns', () => {
        const result = runAgainstLocale({
            save: 'Save changes',
            role: 'Super Admin',
            city: 'New York',
        });

        assert.equal(result.status, 0, result.stderr);
    });

    it('fails Title Case and acronym+Word labels', () => {
        const result = runAgainstLocale({
            bad: 'Delete User',
            keys: 'API Keys',
        });

        assert.equal(result.status, 1);
        assert.match(result.stderr, /Delete User/);
        assert.match(result.stderr, /API Keys/);
    });

    it('accepts product-locale proper nouns via --allow', () => {
        const withoutAllow = runAgainstLocale({
            country: 'United States',
        });
        const withAllow = runAgainstLocale(
            {
                country: 'United States',
            },
            ['--allow=United States'],
        );

        assert.equal(withoutAllow.status, 1);
        assert.match(withoutAllow.stderr, /United States/);
        assert.equal(withAllow.status, 0, withAllow.stderr);
    });
});
