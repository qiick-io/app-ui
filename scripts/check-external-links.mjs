#!/usr/bin/env node
/**
 * Drift check: each JSX/HTML element with target="_blank" must set
 * rel="noopener noreferrer" on that same element (or use `@qiick/external-link`).
 *
 * Scope: `registry/src` by default. Pass a directory to scan another tree in this
 * repo; product apps are not gated until a sync entry point exists.
 *
 * Usage:
 *   node scripts/check-external-links.mjs
 *   node scripts/check-external-links.mjs path/to/src
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.resolve(
    process.argv[2] ?? path.join(root, 'registry/src'),
);
const findings = [];

/** Strip // and /* * / comments so commented examples do not fail the check. */
function stripComments(source) {
    return source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/**
 * True when this opening tag's attributes include a compliant rel.
 *
 * @param {string} openingTag
 */
function hasNoopenerNoreferrer(openingTag) {
    return (
        /rel\s*=\s*["']noopener noreferrer["']/.test(openingTag) ||
        /rel\s*=\s*["']noreferrer noopener["']/.test(openingTag) ||
        /rel\s*=\s*\{\s*["']noopener noreferrer["']\s*\}/.test(openingTag) ||
        /rel\s*=\s*\{\s*["']noreferrer noopener["']\s*\}/.test(openingTag)
    );
}

/**
 * True when this opening tag opens a new browsing context.
 *
 * @param {string} openingTag
 */
function hasBlankTarget(openingTag) {
    return (
        /target\s*=\s*["']_blank["']/.test(openingTag) ||
        /target\s*=\s*\{\s*["']_blank["']\s*\}/.test(openingTag)
    );
}

/**
 * @param {string} filePath
 * @param {string} source
 */
function checkFile(filePath, source) {
    const withoutComments = stripComments(source);
    const tagPattern = /<([A-Za-z][\w.-]*)\b[^>]*\/?>/g;
    let match = tagPattern.exec(withoutComments);

    while (match) {
        const openingTag = match[0];
        const tagName = match[1];

        if (
            tagName !== 'a' &&
            tagName !== 'ExternalLink' &&
            !hasBlankTarget(openingTag)
        ) {
            match = tagPattern.exec(withoutComments);
            continue;
        }

        if (tagName === 'ExternalLink') {
            match = tagPattern.exec(withoutComments);
            continue;
        }

        if (hasBlankTarget(openingTag) && !hasNoopenerNoreferrer(openingTag)) {
            const line = withoutComments
                .slice(0, match.index)
                .split('\n').length;
            findings.push(
                `${path.relative(root, filePath)}:${line}: target="_blank" without rel="noopener noreferrer"`,
            );
        }

        match = tagPattern.exec(withoutComments);
    }
}

/**
 * @param {string} directory
 */
function walk(directory) {
    if (!fs.existsSync(directory)) {
        console.error(`check-external-links: missing ${directory}`);
        process.exit(1);
    }

    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const fullPath = path.join(directory, entry.name);

        if (entry.isDirectory()) {
            walk(fullPath);
            continue;
        }

        if (!/\.(tsx|ts|jsx|js)$/.test(entry.name)) {
            continue;
        }

        if (fullPath.endsWith(`${path.sep}external-link.tsx`)) {
            continue;
        }

        checkFile(fullPath, fs.readFileSync(fullPath, 'utf8'));
    }
}

walk(sourceRoot);

if (findings.length > 0) {
    console.error('check-external-links: failures:\n');
    console.error(findings.map((finding) => `  ${finding}`).join('\n'));
    console.error(
        '\nUse @qiick/external-link or set rel="noopener noreferrer" on each element.',
    );
    console.error(
        'Scope: app-ui registry/src (or an explicit path). Not a product gate yet.',
    );
    process.exit(1);
}

console.log(
    `check-external-links: ok (${path.relative(root, sourceRoot) || sourceRoot})`,
);
