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

/**
 * Strip // and /* * / comments so commented examples do not fail the check.
 *
 * @param {string} source
 */
function stripComments(source) {
    return source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/**
 * True when this opening tag's attributes include a compliant `rel` (not `data-rel`).
 *
 * @param {string} openingTag
 */
function hasNoopenerNoreferrer(openingTag) {
    return (
        /(?<![\w-])rel\s*=\s*["']noopener noreferrer["']/.test(openingTag) ||
        /(?<![\w-])rel\s*=\s*["']noreferrer noopener["']/.test(openingTag) ||
        /(?<![\w-])rel\s*=\s*\{\s*["']noopener noreferrer["']\s*\}/.test(
            openingTag,
        ) ||
        /(?<![\w-])rel\s*=\s*\{\s*["']noreferrer noopener["']\s*\}/.test(
            openingTag,
        )
    );
}

/**
 * True when this opening tag sets the real `target` attribute to `_blank`
 * (not `data-target`).
 *
 * @param {string} openingTag
 */
function hasBlankTarget(openingTag) {
    return (
        /(?<![\w-])target\s*=\s*["']_blank["']/.test(openingTag) ||
        /(?<![\w-])target\s*=\s*\{\s*["']_blank["']\s*\}/.test(openingTag)
    );
}

/**
 * Collect JSX/HTML opening tags, respecting quotes and `{...}` attribute
 * expressions so an arrow-function prop does not truncate the tag. Top-level
 * string literals are skipped so example JSX inside a string is not scanned.
 *
 * @param {string} source
 * @returns {Array<{ tag: string, index: number }>}
 */
function collectOpeningTags(source) {
    const openingTags = [];
    let index = 0;

    while (index < source.length) {
        const char = source[index];

        if (char === '"' || char === "'" || char === '`') {
            const quote = char;
            index += 1;

            while (index < source.length) {
                if (source[index] === '\\') {
                    index += 2;
                    continue;
                }

                if (source[index] === quote) {
                    index += 1;
                    break;
                }

                index += 1;
            }

            continue;
        }

        if (char !== '<' || !/[A-Za-z]/.test(source[index + 1] ?? '')) {
            index += 1;
            continue;
        }

        const start = index;
        index += 1;

        while (index < source.length && /[\w.-]/.test(source[index])) {
            index += 1;
        }

        let braceDepth = 0;
        let quote = null;

        while (index < source.length) {
            const current = source[index];

            if (quote !== null) {
                if (current === '\\') {
                    index += 2;
                    continue;
                }

                if (current === quote) {
                    quote = null;
                }

                index += 1;
                continue;
            }

            if (current === '"' || current === "'" || current === '`') {
                quote = current;
                index += 1;
                continue;
            }

            if (current === '{') {
                braceDepth += 1;
                index += 1;
                continue;
            }

            if (current === '}') {
                braceDepth = Math.max(0, braceDepth - 1);
                index += 1;
                continue;
            }

            if (braceDepth === 0 && current === '>') {
                openingTags.push({
                    tag: source.slice(start, index + 1),
                    index: start,
                });
                index += 1;
                break;
            }

            index += 1;
        }
    }

    return openingTags;
}

/**
 * @param {string} filePath
 * @param {string} source
 * @param {string[]} findings
 */
function checkFile(filePath, source, findings) {
    const withoutComments = stripComments(source);

    for (const { tag, index } of collectOpeningTags(withoutComments)) {
        const tagNameMatch = /^<([A-Za-z][\w.-]*)/.exec(tag);
        const tagName = tagNameMatch?.[1];

        if (tagName === undefined || tagName === 'ExternalLink') {
            continue;
        }

        if (!hasBlankTarget(tag)) {
            continue;
        }

        if (hasNoopenerNoreferrer(tag)) {
            continue;
        }

        const line = withoutComments.slice(0, index).split('\n').length;
        findings.push(
            `${path.relative(root, filePath)}:${line}: target="_blank" without rel="noopener noreferrer"`,
        );
    }
}

/**
 * @param {string} directory
 * @param {string[]} findings
 */
function walk(directory, findings) {
    if (!fs.existsSync(directory)) {
        console.error(`check-external-links: missing ${directory}`);
        process.exit(1);
    }

    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const fullPath = path.join(directory, entry.name);

        if (entry.isDirectory()) {
            walk(fullPath, findings);
            continue;
        }

        if (!/\.(tsx|ts|jsx|js)$/.test(entry.name)) {
            continue;
        }

        if (fullPath.endsWith(`${path.sep}external-link.tsx`)) {
            continue;
        }

        checkFile(fullPath, fs.readFileSync(fullPath, 'utf8'), findings);
    }
}

const findings = [];
walk(sourceRoot, findings);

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
