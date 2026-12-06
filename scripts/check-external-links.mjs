#!/usr/bin/env node
/**
 * Drift check: `target="_blank"` in registry sources must keep
 * `rel="noopener noreferrer"` (or use `@qiick/external-link`).
 *
 * Usage: node scripts/check-external-links.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.join(root, 'registry/src');
const findings = [];

/**
 * @param {string} directory
 */
function walk(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const fullPath = path.join(directory, entry.name);

        if (entry.isDirectory()) {
            walk(fullPath);
            continue;
        }

        if (!/\.(tsx|ts|jsx|js)$/.test(entry.name)) {
            continue;
        }

        const source = fs.readFileSync(fullPath, 'utf8');

        if (
            !source.includes('target="_blank"') &&
            !source.includes("target='_blank'")
        ) {
            continue;
        }

        const relativePath = path.relative(root, fullPath);

        if (relativePath.endsWith('components/external-link.tsx')) {
            continue;
        }

        const hasNoopenerNoreferrer =
            /rel=["']noopener noreferrer["']/.test(source) ||
            /rel=["']noreferrer noopener["']/.test(source);

        if (!hasNoopenerNoreferrer) {
            findings.push(relativePath);
        }
    }
}

walk(sourceRoot);

if (findings.length > 0) {
    console.error(
        'check-external-links: target="_blank" without rel="noopener noreferrer":\n',
    );
    console.error(findings.map((finding) => `  ${finding}`).join('\n'));
    console.error(
        '\nUse @qiick/external-link or set rel="noopener noreferrer".',
    );
    process.exit(1);
}

console.log('check-external-links: ok');
