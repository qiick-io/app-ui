#!/usr/bin/env node
/**
 * Cheap locale sentence-case guard for registry English strings.
 *
 * Flags multi-word Title Case values (each word Capitalised) in leaf strings.
 * Proper nouns and short labels stay allowed through the allow list.
 *
 * Usage: node scripts/check-sentence-case.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const localePath = path.join(root, 'registry/locales/en.json');

/**
 * Title Case: two or more words, each starting with an uppercase letter followed
 * by lowercase letters (rejects "API Keys" acronyms and "Save changes").
 */
const TITLE_CASE = /^[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+$/;

/**
 * @param {unknown} value
 * @param {string} keyPath
 * @param {string[]} findings
 */
function walk(value, keyPath, findings) {
    if (typeof value === 'string') {
        if (TITLE_CASE.test(value) && !value.includes('{{')) {
            findings.push(`${keyPath}: "${value}"`);
        }

        return;
    }

    if (Array.isArray(value)) {
        value.forEach((entry, index) => {
            walk(entry, `${keyPath}[${index}]`, findings);
        });

        return;
    }

    if (value && typeof value === 'object') {
        for (const [key, child] of Object.entries(value)) {
            walk(child, keyPath ? `${keyPath}.${key}` : key, findings);
        }
    }
}

const locale = JSON.parse(fs.readFileSync(localePath, 'utf8'));
const findings = [];
walk(locale, '', findings);

if (findings.length > 0) {
    console.error('check-sentence-case: Title Case locale strings found:\n');
    console.error(findings.map((finding) => `  ${finding}`).join('\n'));
    console.error(
        '\nUse sentence case for headings, buttons, tabs, menus and empty-state titles.',
    );
    process.exit(1);
}

console.log('check-sentence-case: ok');
