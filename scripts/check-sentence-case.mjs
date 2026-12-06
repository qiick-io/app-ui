#!/usr/bin/env node
/**
 * Sentence-case guard for registry English locale strings (app-ui only).
 *
 * Scope: `registry/locales/en.json` by default. Pass a locale JSON path to check
 * another file in this repo; product apps are not gated by this script until a
 * sync entry point exists — re-run locally with an explicit path if needed.
 *
 * Flags multi-word labels that look like Title Case, including acronym+Word
 * forms such as "API Keys". Proper nouns and fleet role names are allow-listed;
 * pass `--allow=United States,Foo Bar` for product-locale exceptions.
 *
 * Usage:
 *   node scripts/check-sentence-case.mjs
 *   node scripts/check-sentence-case.mjs path/to/en.json
 *   node scripts/check-sentence-case.mjs path/to/en.json --allow=United States
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argumentsList = process.argv.slice(2);
const localeArgument = argumentsList.find(
    (argument) => !argument.startsWith('--'),
);
const localePath = path.resolve(
    localeArgument ?? path.join(root, 'registry/locales/en.json'),
);

/**
 * Exact strings that stay Title Case on purpose (roles, places, product names).
 * Keep this list short and explicit — do not invent fuzzy exceptions.
 */
const ALLOWED_TITLE_CASE = new Set(['Super Admin', 'New York']);

for (const argument of argumentsList) {
    if (!argument.startsWith('--allow=')) {
        continue;
    }

    for (const allowed of argument.slice('--allow='.length).split(',')) {
        const trimmed = allowed.trim();

        if (trimmed !== '') {
            ALLOWED_TITLE_CASE.add(trimmed);
        }
    }
}

/**
 * Classic Title Case ("Delete User") and acronym+Word Title Case ("API Keys").
 * Word+ACRONYM labels ("Endpoint URL") and sentence case ("Save changes") pass.
 */
const CLASSIC_TITLE_CASE = /^[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+$/;
const ACRONYM_TITLE_CASE = /^[A-Z]{2,}(?:\s+[A-Z][a-z]+)+$/;

/**
 * @param {unknown} value
 * @param {string} keyPath
 * @param {string[]} findings
 */
function walk(value, keyPath, findings) {
    if (typeof value === 'string') {
        if (
            (CLASSIC_TITLE_CASE.test(value) ||
                ACRONYM_TITLE_CASE.test(value)) &&
            !ALLOWED_TITLE_CASE.has(value) &&
            !value.includes('{{')
        ) {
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

if (!fs.existsSync(localePath)) {
    console.error(`check-sentence-case: missing ${localePath}`);
    process.exit(1);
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
    console.error(
        'Scope: app-ui registry locales (or an explicit path). Not a product gate yet.',
    );
    console.error(
        'Product exceptions: pass --allow=United States,Other Name when scanning a product locale.',
    );
    process.exit(1);
}

console.log(
    `check-sentence-case: ok (${path.relative(root, localePath) || localePath})`,
);
