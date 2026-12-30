#!/usr/bin/env node
/**
 * Writes the qiick standards pack into a repo, or checks that the repo's copy
 * still matches (Node 20+, no dependencies).
 *
 *     node sync-standards.mjs [--target <repo root>] [--check]
 *
 * The sources are `standards/` next to this script. The target repo describes
 * itself in `qiick-standards.json`:
 *
 *     {
 *         "ref": "vX.Y.Z",                 // app-ui tag (or branch) its CI checks against
 *         "uiPreset": "Teal",              // brand preset; omit in repos without a UI
 *         "php": true,                     // Pest architecture test
 *         "frontendRoots": ["resources/js"], // kebab-case file name check
 *         "oxlint": true,                  // Vite+ apps: the shared Oxlint configs
 *         "eslint": true,                  // repos still on ESLint: the shared ESLint config
 *         "app": true,                     // self-hosted app: stack and distribution rules
 *         "package": true,                 // Composer package: must consume package-matrix.yml
 *         "erasure": true,                 // package with an eraser: gets tests/Erasure (false: no personal data)
 *         "erasureExemptReason": "…",      // required with "erasure": false: why the package holds no personal data
 *         "patterns": ["command-palette"], // optional UI patterns it adopts (standards/patterns.json)
 *         "requiredItems": ["page-layout"], // registry items it must install (check-drift.mjs)
 *         "divergences": {                  // registry strings and/or conformance objects
 *             "page-layout": "Why",
 *             "C12": { "reason": "…", "decision": "knowledge/decisions/…", "review_by": "YYYY-MM-DD" }
 *         },
 *         "conformance": { "userModel": "App\\Models\\User", "apiPrefix": "api/v1" },
 *         "conventions": { "divergences": {} }, // fleet conventions (check-conventions.mjs)
 *         "supplyChainFixturePaths": ["tests/Fixtures/vulnerable"] // optional; F24 Dependabot exclusions
 *     }
 *
 * Managed files are of two kinds:
 *
 * - whole files (`.cursor/rules/*.mdc`, the architecture test, …): the repo's
 *   copy must match byte for byte (line endings aside);
 *   `docs/agents/<page>.md` holds every rule page in full;
 * - blocks inside `AGENTS.md`, `CLAUDE.md` and `.github/copilot-instructions.md`
 *   between the visible `qiick-standards:begin` / `:end` blockquote lines (legacy
 *   HTML comment delimiters are migrated on sync): only the block is
 *   managed; everything outside it is the repo's own.
 *
 * `--check` fails on a missing or different managed file or block, on a
 * missing AGENTS.md topic, on inline Boost guidelines, on an AGENTS.md larger
 * than 16 KB, on a frontend name that is not kebab-case, on graphify git
 * hygiene (`.gitignore` must ignore `graphify-out/`, no tracked `graphify-out/`
 * path, and `.gitattributes` must not contain `merge=graphify`), and — when
 * `"package": true` — on a CI matrix that does not consume package-matrix.yml
 * (see docs/package-matrix.md), and — with a `conventions` object — on a fleet
 * convention its source breaks (standards/rules/conventions.md). Products also
 * check browser origins (F47).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findBrowserOriginViolations } from '../standards/scripts/check-browser-origins.mjs';
import { findConventionViolations } from '../standards/scripts/check-conventions.mjs';
import { reportDependencyBaseline } from '../standards/scripts/check-dependency-baseline.mjs';
import { findFleetSecurityViolations } from '../standards/scripts/check-fleet-security.mjs';
import {
    findPackageMatrixViolations,
    listWorkflowFiles,
} from '../standards/scripts/check-package-matrix.mjs';

const CONFIG_FILE = 'qiick-standards.json';
/** Matches every historical HTML comment opening line for the managed block. */
const LEGACY_BLOCK_BEGIN_PREFIX = '<!-- qiick-standards:begin';
/** @deprecated Product repos may still carry this exact line until the next sync. */
const LEGACY_BLOCK_BEGIN =
    '<!-- qiick-standards:begin. Generated from qiick-io/app-ui standards: do not edit inside this block, run the sync (see qiick-standards.json). -->';
const LEGACY_BLOCK_END = '<!-- qiick-standards:end -->';
const BLOCK_BEGIN =
    '> **qiick-standards:begin.** Generated from qiick-io/app-ui standards. Do not edit inside this block; run the sync (see `qiick-standards.json`).';
const BLOCK_END = '> **qiick-standards:end.**';
const CURSOR_RULE_NOTICE =
    '> **Managed file.** Generated from qiick-io/app-ui standards. Do not edit; run the sync. Repo-only rules go in `AGENTS.md` or another `.mdc` file.';
/** The task trigger for the complete, on-demand rule page. */
const DETAIL_MARKER = /^<!-- qiick-standards:detail when: (.+?) -->\n+/m;
const DETAIL_DIRECTORY = 'docs/agents';
/** Visible notice on synced Markdown pages Instituta and other tools index as plain text. */
const SYNC_MANAGED_MARKDOWN_NOTICE =
    '> **Managed file.** Generated from qiick-io/app-ui standards. Do not edit in product repos; change `standards/` in app-ui and run the sync from your pinned app-ui ref.';
const AGENT_INSTRUCTIONS_TARGET_BYTES = 10_000;
const AGENT_INSTRUCTIONS_MAX_BYTES = 16_000;
const AGENT_TOPIC_LINK = /\]\((docs\/agents\/[^\s)#]+\.md)(?:#[^\s)]*)?\)/g;
const DOCS_URL = 'https://github.com/qiick-io/app-ui/blob/develop';
const KEBAB_CASE_NAME =
    /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*$/;

const standardsRoot = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    '..',
    'standards',
);

const normalize = (text) => text.replace(/\r\n/g, '\n');

/**
 * @param {string} relativePath - Path under `standards/`
 */
function readSource(relativePath) {
    return normalize(
        fs.readFileSync(path.join(standardsRoot, relativePath), 'utf8'),
    );
}

/**
 * Every file under a directory, recursively.
 * @param {string} directory
 * @returns {string[]} Absolute paths
 */
function listFilesRecursive(directory) {
    /** @type {string[]} */
    const files = [];

    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const absolutePath = path.join(directory, entry.name);

        if (entry.isDirectory()) {
            files.push(...listFilesRecursive(absolutePath));
        } else if (entry.isFile()) {
            files.push(absolutePath);
        }
    }

    return files;
}

/**
 * @typedef {{ title: string, page: string, variants?: string[], isCore?: boolean, requiredItems?: string[] }} OptionalPattern
 * @typedef {Record<string, OptionalPattern>} PatternCatalogue
 */

/**
 * The optional UI patterns an app may adopt (`standards/patterns.json`).
 * @returns {PatternCatalogue}
 */
function readPatternCatalogue() {
    return JSON.parse(readSource('patterns.json')).patterns;
}

/**
 * Checks the `patterns` an app declares against the catalogue: every name must
 * exist, and a pattern with variants needs exactly one of them (`name:variant`),
 * so the agent files can tell which accepted variant this app follows.
 * @param {{ patterns?: unknown, requiredItems?: unknown }} config
 * @param {PatternCatalogue} catalogue
 * @returns {string[]} Errors, empty when the declaration is valid
 */
export function validatePatterns(config, catalogue) {
    if (config.patterns === undefined) {
        return [];
    }

    if (
        !Array.isArray(config.patterns) ||
        config.patterns.some((entry) => typeof entry !== 'string')
    ) {
        return [`${CONFIG_FILE}: "patterns" must be a list of names.`];
    }

    /** @type {string[]} */
    const errors = [];
    const seenNames = new Set();

    for (const entry of config.patterns) {
        const [name, variant] = entry.split(':');
        const pattern = catalogue[name];

        if (!pattern) {
            errors.push(
                `${CONFIG_FILE}: "${name}" is not an optional pattern (see standards/patterns.json).`,
            );
            continue;
        }

        if (seenNames.has(name)) {
            errors.push(`${CONFIG_FILE}: "${name}" is listed twice.`);
        }

        seenNames.add(name);

        for (const item of pattern.requiredItems ?? []) {
            if (
                !Array.isArray(config.requiredItems) ||
                !config.requiredItems.includes(item)
            ) {
                errors.push(
                    `${CONFIG_FILE}: pattern "${name}" needs "${item}" in "requiredItems".`,
                );
            }
        }

        const variants = pattern.variants ?? [];

        if (variants.length > 0 && !variants.includes(variant)) {
            errors.push(
                `${CONFIG_FILE}: "${name}" needs one of its variants: ${variants.map((candidate) => `"${name}:${candidate}"`).join(', ')}.`,
            );
        }

        if (variants.length === 0 && variant !== undefined) {
            errors.push(`${CONFIG_FILE}: "${name}" has no variants.`);
        }
    }

    return errors;
}

/**
 * The sentence the UI rules show for the optional patterns this app adopts.
 * @param {string[]} adoptedPatterns - `name` or `name:variant` entries, already validated
 * @param {PatternCatalogue} catalogue
 */
function describeAdoptedPatterns(adoptedPatterns, catalogue) {
    // Keep old declarations valid when a previously optional pattern goes fleet-wide.
    const optionalPatterns = adoptedPatterns.filter(
        (entry) => !catalogue[entry.split(':')[0]]?.isCore,
    );

    if (optionalPatterns.length === 0) {
        return 'none';
    }

    return optionalPatterns
        .map((entry) => {
            const [name, variant] = entry.split(':');
            const label = variant ? `${name} (${variant})` : name;

            return `[${label}](${DOCS_URL}/${catalogue[name].page})`;
        })
        .join(', ');
}

/**
 * @param {{ uiPreset?: string, app?: boolean, php?: boolean, package?: boolean, patterns?: string[] }} config
 * @param {PatternCatalogue} catalogue
 * @returns {Record<string, string>} Rule page name => Markdown
 */
function renderRulePages(config, catalogue) {
    /** @type {Record<string, string>} */
    const pages = {
        ...(config.app ? { stack: readSource('rules/stack.md') } : {}),
        code: readSource('rules/code.md'),
        graphify: readSource('rules/graphify.md'),
        ...(config.php
            ? {
                  backend: readSource('rules/backend.md'),
                  conventions: readSource('rules/conventions.md'),
                  erasure: readSource('rules/erasure.md'),
                  users: readSource('rules/users.md'),
              }
            : {}),
        ...(config.package
            ? { dependencies: readSource('rules/dependencies.md') }
            : {}),
        testing: readSource('rules/testing.md'),
        git: readSource('rules/git.md'),
        repository: readSource('rules/repository.md'),
        operations: readSource('rules/operations.md'),
        security: readSource('rules/security.md'),
        'supply-chain': readSource('rules/supply-chain.md'),
        compliance: readSource('rules/compliance.md'),
        identity: readSource('rules/identity.md'),
        release: readSource('rules/release.md'),
        checks: readSource('rules/checks.md'),
    };

    if (config.app) {
        pages.distribution = readSource('rules/distribution.md');
    }

    if (config.uiPreset) {
        pages.ui = readSource('rules/ui.md')
            .replace('{{preset}}', config.uiPreset)
            .replace(
                '{{patterns}}',
                describeAdoptedPatterns(config.patterns ?? [], catalogue),
            )
            .replace('{{catalogue}}', renderCatalogueTable(catalogue));
    }

    return pages;
}

/**
 * The optional patterns as a Markdown table for the UI details page.
 * @param {PatternCatalogue} catalogue
 */
function renderCatalogueTable(catalogue) {
    const entries = Object.entries(catalogue).filter(
        ([, pattern]) => !pattern.isCore,
    );

    if (entries.length === 0) {
        return 'No optional pattern is published yet.';
    }

    const rows = entries.map(([name, pattern]) => {
        const variants = pattern.variants ?? [];
        const declarations =
            variants.length === 0
                ? [name]
                : variants.map((variant) => `${name}:${variant}`);

        return [
            pattern.title,
            declarations.map((declaration) => `\`${declaration}\``).join(', '),
            `${DOCS_URL}/${pattern.page}`,
        ];
    });

    return markdownTable(
        ['Optional pattern', 'Name in `patterns`', 'Page'],
        rows,
    );
}

/**
 * A Markdown table with padded columns, as Prettier writes it, so a repo that
 * formats its Markdown never rewrites the managed files.
 * @param {string[]} header
 * @param {string[][]} rows
 */
function markdownTable(header, rows) {
    const widths = header.map((cell, column) =>
        Math.max(cell.length, ...rows.map((row) => row[column].length)),
    );
    const line = (cells) =>
        `| ${cells.map((cell, column) => cell.padEnd(widths[column])).join(' | ')} |`;

    return [
        line(header),
        `| ${widths.map((width) => '-'.repeat(width)).join(' | ')} |`,
        ...rows.map(line),
    ].join('\n');
}

/**
 * A required reading trigger for a topic whose full rules are synced below.
 * @param {string} name - Rule page name (`code`, `ui`, …)
 * @param {string} page - Markdown with an optional detail marker
 */
function agentTopicLink(name, page) {
    const trigger = page.match(DETAIL_MARKER)?.[1];

    if (!trigger) {
        throw new Error(
            `standards/rules/${name}.md needs an agent reading trigger.`,
        );
    }

    const topicPath = `${DETAIL_DIRECTORY}/${name}.md`;

    return `- Read [${topicPath}](${topicPath}) before ${trigger}.`;
}

/**
 * A rule page in full, for `docs/agents/` and the Cursor rules.
 * @param {string} page - Markdown with an optional detail marker
 */
const fullPage = (page) => page.replace(DETAIL_MARKER, '');

/**
 * @param {string} body - Markdown without a leading managed notice
 */
const managedMarkdownPage = (body) =>
    `${SYNC_MANAGED_MARKDOWN_NOTICE}\n\n${body.trim()}\n`;

/**
 * @param {string} body
 */
const block = (body) => `${BLOCK_BEGIN}\n\n${body.trim()}\n\n${BLOCK_END}`;

/**
 * @param {string} description
 * @param {string} frontmatter - `alwaysApply` / `globs` lines
 * @param {string} body
 */
const cursorRule = (description, frontmatter, body) =>
    `---\ndescription: ${description}\n${frontmatter}\n---\n\n${CURSOR_RULE_NOTICE}\n\n${body.trim()}\n`;

/**
 * Everything the pack writes into a repo with this config.
 * @param {{ uiPreset?: string, php?: boolean, eslint?: boolean, oxlint?: boolean, app?: boolean, package?: boolean, conventions?: object, frontendRoots?: string[], patterns?: string[], erasure?: boolean }} config
 * @param {PatternCatalogue} [catalogue] - Defaults to `standards/patterns.json`
 * @returns {{ path: string, kind: 'file' | 'block' | 'template', content: string }[]}
 */
export function renderOutputs(config, catalogue = readPatternCatalogue()) {
    const pages = renderRulePages(config, catalogue);
    const agentsBody = [
        readSource('agents.md').trim(),
        ...(config.app
            ? [
                  '## Stack\n\nProducts use the official Laravel React starter kit (Laravel, Inertia, React, TypeScript, Tailwind and shadcn), Vite+, npm, SQLite by default, and Pest.',
              ]
            : []),
        '## Read before working',
        Object.entries(pages)
            .map(([name, page]) => agentTopicLink(name, page))
            .join('\n'),
    ].join('\n\n');

    /** @type {{ path: string, kind: 'file' | 'block' | 'template', content: string }[]} */
    const outputs = [
        { path: 'AGENTS.md', kind: 'block', content: block(agentsBody) },
        {
            path: 'CLAUDE.md',
            kind: 'block',
            content: block(
                "@AGENTS.md\n\nRead and follow `AGENTS.md` (imported above): the qiick standards and this repo's own rules.",
            ),
        },
        {
            path: '.github/copilot-instructions.md',
            kind: 'block',
            content: block(
                `${agentsBody.replaceAll('](docs/agents/', '](../docs/agents/')}\n\nRead the repository-specific rules in [AGENTS.md](../AGENTS.md).`,
            ),
        },
        {
            path: '.cursor/rules/code-craftsmanship.mdc',
            kind: 'file',
            content: cursorRule(
                'qiick code standard: names, suffixes, architecture, docs, contracts',
                'alwaysApply: true',
                // Cursor adds this file to every request. The other topics load on demand through AGENTS.md.
                `${fullPage(pages.code).trim()}\n\nFor every other topic, read the \`docs/agents/\` page that \`AGENTS.md\` names for the task.`,
            ),
        },
        {
            path: '.cursor/rules/testing.mdc',
            kind: 'file',
            content: cursorRule(
                'qiick testing rules: Pest, browser tests, architecture test',
                'globs: "**/*Test.php,**/*.test.ts,**/*.test.tsx,**/*.spec.ts,**/*.spec.tsx"\nalwaysApply: false',
                fullPage(pages.testing),
            ),
        },
        {
            path: '.cursor/rules/no-auto-release.mdc',
            kind: 'file',
            content: cursorRule(
                'Never release, tag or merge to main without the maintainer',
                'alwaysApply: true',
                fullPage(pages.release),
            ),
        },
        {
            path: '.cursor/commands/code-comments.md',
            kind: 'file',
            content: readSource('rules/comments.md'),
        },
    ];

    if (config.app === true) {
        outputs.push({
            path: 'scripts/check-browser-origins.mjs',
            kind: 'file',
            content: readSource('scripts/check-browser-origins.mjs'),
        });
    }

    // F8 / C76: packages prove foreign key indexes in their own suite (the conformance suite is app-scoped).
    if (config.package && config.php) {
        outputs.push({
            path: 'tests/Feature/ForeignKeyIndexTest.php',
            kind: 'template',
            content: readSource('php/ForeignKeyIndexTest.php'),
        });
    }

    if (config.package) {
        outputs.push({
            path: 'docs/dependencies.md',
            kind: 'template',
            content: readSource('templates/dependencies.md'),
        });
    }

    // Convention starting points, written once so product evidence stays repo-owned.
    if (config.conventions) {
        const conventionTemplates = config.package
            ? {
                  'docs/public-api.md': 'public-api.md',
                  'docs/security-checklist.md': 'security-checklist.md',
              }
            : config.app
              ? {
                    'docs/beta-readiness.md': 'beta-readiness.md',
                    'docs/runbooks/secrets.md': 'runbook-secrets.md',
                    'docs/runbooks/backup.md': 'runbook-backup.md',
                    'docs/runbooks/deploy.md': 'runbook-deploy.md',
                    'docs/runbooks/incident.md': 'runbook-incident.md',
                    'docs/privacy.md': 'privacy.md',
                    'docs/asvs.md': 'asvs.md',
                }
              : {};

        for (const [targetPath, template] of Object.entries(
            conventionTemplates,
        )) {
            outputs.push({
                path: targetPath,
                kind: 'template',
                content: readSource(`templates/${template}`),
            });
        }
    }

    for (const [name, page] of Object.entries(pages)) {
        outputs.push({
            path: `${DETAIL_DIRECTORY}/${name}.md`,
            kind: 'file',
            content: managedMarkdownPage(fullPage(page)),
        });
    }

    if (pages.ui) {
        outputs.push({
            path: '.cursor/rules/accessibility-and-theme.mdc',
            kind: 'file',
            content: cursorRule(
                'qiick app UI: registry first, theme tokens, WCAG 2.2 AA',
                'globs: "**/*.tsx"\nalwaysApply: false',
                fullPage(pages.ui),
            ),
        });
    }

    if (config.php) {
        outputs.push(
            {
                path: 'tests/Arch/NamingArchitectureTest.php',
                kind: 'file',
                content: readSource('php/NamingArchitectureTest.php'),
            },
            {
                path: 'tests/Arch/naming-architecture.php',
                kind: 'template',
                content: readSource('php/naming-architecture.php'),
            },
        );

        // Fleet conformance suite: every managed file under standards/php/conformance/
        // except the repo-owned hooks.php template.
        const conformanceRoot = path.join(standardsRoot, 'php/conformance');

        for (const absolutePath of listFilesRecursive(conformanceRoot)) {
            const relative = path.relative(conformanceRoot, absolutePath);
            const posixRelative = relative.split(path.sep).join('/');

            if (posixRelative === 'hooks.php') {
                outputs.push({
                    path: 'tests/Conformance/hooks.php',
                    kind: 'template',
                    content: readSource('php/conformance/hooks.php'),
                });
                continue;
            }

            outputs.push({
                path: `tests/Conformance/${posixRelative}`,
                kind: 'file',
                content: readSource(`php/conformance/${posixRelative}`),
            });
        }
    }

    // Users standard: every product's User model stores email in the canonical form (C78).
    if (config.app && config.php) {
        outputs.push({
            path: 'app/Traits/NormalisesUserEmailTrait.php',
            kind: 'file',
            content: readSource('php/users/NormalisesUserEmailTrait.php'),
        });
    }

    // Package erasure suite (E1–E14): opt-in, so a re-sync never turns a package
    // red before it has an eraser; each package sets `"erasure": true` in the PR
    // that adds its eraser. fixture.php is the package's own.
    if (isErasureSuiteInstalled(config)) {
        const erasureRoot = path.join(standardsRoot, 'php/erasure');

        for (const absolutePath of listFilesRecursive(erasureRoot)) {
            const posixRelative = path
                .relative(erasureRoot, absolutePath)
                .split(path.sep)
                .join('/');

            outputs.push({
                path: `tests/Erasure/${posixRelative}`,
                kind: posixRelative === 'fixture.php' ? 'template' : 'file',
                content: readSource(`php/erasure/${posixRelative}`),
            });
        }
    }

    // Laravel apps with the qiick UI: the theme-token ratchet over resources/js
    // (raw palette / #hex debt in the repo's own baseline, arbitrary font sizes never).
    if (config.php && config.uiPreset) {
        outputs.push(
            {
                path: 'scripts/check-ui-tokens.mjs',
                kind: 'file',
                content: readSource('scripts/check-ui-tokens.mjs'),
            },
            {
                path: 'scripts/ui-token-baseline.txt',
                kind: 'template',
                content: readSource('templates/ui-token-baseline.txt'),
            },
        );
    }

    outputs.push({
        path: 'scripts/qiick-ratchet.mjs',
        kind: 'file',
        content: readSource('scripts/qiick-ratchet.mjs'),
    });

    // Changelog fragments: the release script and the page that explains them.
    outputs.push(
        {
            path: 'scripts/changelog.mjs',
            kind: 'file',
            content: readSource('scripts/changelog.mjs'),
        },
        {
            path: 'changelog.d/README.md',
            kind: 'file',
            content: readSource('templates/changelog-fragments.md'),
        },
    );

    // Repos with a frontend: the legacy web platform ratchet over Chrome's
    // `legacy-scan`, with the repo's own measured baseline (rules/checks.md).
    if ((config.frontendRoots ?? []).length > 0) {
        outputs.push(
            {
                path: 'knip.json',
                kind: 'template',
                content: readSource('templates/knip.json'),
            },
            {
                path: 'scripts/check-legacy-web.mjs',
                kind: 'file',
                content: readSource('scripts/check-legacy-web.mjs'),
            },
            {
                path: 'legacy-scan-baseline.json',
                kind: 'template',
                content: readSource('templates/legacy-scan-baseline.json'),
            },
        );
    }

    if (config.eslint) {
        outputs.push({
            path: 'qiick-standards.eslint.js',
            kind: 'file',
            content: readSource('eslint/qiick-standards.eslint.js'),
        });
    }

    // Vite+ apps: the ratcheted rules and the i18n ratchet as Oxlint configs
    // (excubia-app's, the reference since 2026-11-09).
    if (config.oxlint) {
        outputs.push(
            {
                path: '.oxlintrc.standards.json',
                kind: 'file',
                content: readSource('oxlint/oxlintrc.standards.json'),
            },
            {
                path: '.oxlintrc.i18n.json',
                kind: 'file',
                content: readSource('oxlint/oxlintrc.i18n.json'),
            },
            // Counted strings carry every CLDR plural form (run from `lint:i18n`).
            {
                path: 'scripts/check-i18n-plurals.mjs',
                kind: 'file',
                content: readSource('scripts/check-i18n-plurals.mjs'),
            },
        );
    }

    return outputs;
}

/**
 * Every managed-block opening delimiter in a file, for migration and duplicate checks.
 * @param {string} text
 * @returns {{ start: number, kind: 'legacy' | 'visible' }[]}
 */
function findBlockBegins(text) {
    /** @type {{ start: number, kind: 'legacy' | 'visible' }[]} */
    const begins = [];

    let searchFrom = 0;

    while (searchFrom < text.length) {
        const start = text.indexOf(LEGACY_BLOCK_BEGIN_PREFIX, searchFrom);

        if (start === -1) {
            break;
        }

        begins.push({ start, kind: 'legacy' });
        searchFrom = start + LEGACY_BLOCK_BEGIN_PREFIX.length;
    }

    searchFrom = 0;

    while (searchFrom < text.length) {
        const start = text.indexOf(BLOCK_BEGIN, searchFrom);

        if (start === -1) {
            break;
        }

        begins.push({ start, kind: 'visible' });
        searchFrom = start + BLOCK_BEGIN.length;
    }

    return begins.sort((left, right) => left.start - right.start);
}

/**
 * @param {string} text
 * @returns {{ start: number, end: number } | null} Offsets of the managed block
 */
function findBlock(text) {
    const begins = findBlockBegins(text);

    if (begins.length === 0) {
        return null;
    }

    const { start, kind } = begins[0];
    const endMarker = kind === 'legacy' ? LEGACY_BLOCK_END : BLOCK_END;
    const endMarkerIndex = text.indexOf(endMarker, start);

    if (endMarkerIndex === -1) {
        return null;
    }

    return { start, end: endMarkerIndex + endMarker.length };
}

/**
 * @param {string} text
 */
function hasMultipleManagedBlocks(text) {
    return findBlockBegins(text).length > 1;
}

/**
 * A closing delimiter that does not end the single managed block (false green on --check).
 * @param {string} text
 * @param {{ start: number, end: number }} range
 */
function hasStrayClosingDelimiter(text, range) {
    for (const marker of [BLOCK_END, LEGACY_BLOCK_END]) {
        let searchFrom = 0;

        while (searchFrom < text.length) {
            const index = text.indexOf(marker, searchFrom);

            if (index === -1) {
                break;
            }

            if (index !== range.end - marker.length) {
                return true;
            }

            searchFrom = index + marker.length;
        }
    }

    return false;
}

/**
 * @param {string} text
 * @returns {boolean}
 */
function hasInvalidManagedBlockDelimiters(text) {
    const begins = findBlockBegins(text);

    if (begins.length > 1) {
        return true;
    }

    const range = findBlock(text);

    if (!range) {
        return false;
    }

    return hasStrayClosingDelimiter(text, range);
}

/**
 * Repository-owned Markdown must sit behind a blank line so GitHub does not
 * treat the next line as continuing the managed blockquote.
 * @param {string} text
 * @param {{ start: number, end: number }} range
 */
function hasMissingRepositoryOwnedBlockSeparators(text, range) {
    const prefix = text.slice(0, range.start);
    const suffix = text.slice(range.end);

    if (
        prefix.length > 0 &&
        !/^\s*$/.test(prefix) &&
        !prefix.endsWith('\n\n')
    ) {
        return true;
    }

    if (suffix.length === 0 || /^\s*$/.test(suffix)) {
        return false;
    }

    return !suffix.startsWith('\n\n');
}

/**
 * @param {string} managedBlock
 * @param {string} repositoryOwned Outside the managed block; never trimmed.
 */
function joinManagedBlock(managedBlock, repositoryOwned) {
    if (repositoryOwned.length === 0 || /^\s*$/.test(repositoryOwned)) {
        return `${managedBlock}\n`;
    }

    if (repositoryOwned.startsWith('\n\n')) {
        return `${managedBlock}${repositoryOwned}`;
    }

    if (repositoryOwned.startsWith('\n')) {
        return `${managedBlock}\n${repositoryOwned}`;
    }

    return `${managedBlock}\n\n${repositoryOwned}`;
}

/**
 * Inserts or replaces the managed block; strips every legacy or visible block first.
 * @param {string} existing
 * @param {string} managedBlock
 */
function withBlock(existing, managedBlock) {
    let remainder = existing;
    let range;

    while ((range = findBlock(remainder)) !== null) {
        remainder =
            remainder.slice(0, range.start) + remainder.slice(range.end);
    }

    return joinManagedBlock(managedBlock, remainder);
}

/**
 * Files under the frontend roots: the repo's tracked and untracked files when it
 * is a git checkout (so gitignored output such as Wayfinder's is skipped),
 * otherwise everything on disk except `node_modules` and dot entries.
 * @param {string} targetRoot
 * @param {string[]} frontendRoots
 * @returns {string[]} Paths relative to the target root
 */
function listFrontendFiles(targetRoot, frontendRoots) {
    if (frontendRoots.length === 0) {
        return [];
    }

    try {
        return execFileSync(
            'git',
            [
                'ls-files',
                '--cached',
                '--others',
                '--exclude-standard',
                '--',
                ...frontendRoots,
            ],
            {
                cwd: targetRoot,
                encoding: 'utf8',
                stdio: ['ignore', 'pipe', 'ignore'],
            },
        )
            .split('\n')
            .filter(
                (file) =>
                    file !== '' && fs.existsSync(path.join(targetRoot, file)),
            );
    } catch {
        /** @type {string[]} */
        const files = [];
        /**
         * @param {string} directory - Path relative to the target root
         */
        const walk = (directory) => {
            for (const entry of fs.readdirSync(
                path.join(targetRoot, directory),
                {
                    withFileTypes: true,
                },
            )) {
                if (
                    entry.name === 'node_modules' ||
                    entry.name.startsWith('.')
                ) {
                    continue;
                }

                const relativePath = path.posix.join(directory, entry.name);

                if (entry.isDirectory()) {
                    walk(relativePath);
                } else {
                    files.push(relativePath);
                }
            }
        };

        for (const root of frontendRoots) {
            if (fs.existsSync(path.join(targetRoot, root))) {
                walk(root);
            }
        }

        return files;
    }
}

/**
 * Whether `.gitignore` ignores the local `graphify-out/` directory.
 * Accepts the usual forms (`graphify-out/`, `/graphify-out/`, `graphify-out`).
 * @param {string} gitignoreText
 */
export function ignoresGraphifyOut(gitignoreText) {
    for (const rawLine of gitignoreText.split('\n')) {
        const line = rawLine.replace(/#.*$/, '').trim();

        if (line === '' || line.startsWith('!')) {
            continue;
        }

        const pattern = line.replace(/^\//, '').replace(/\/$/, '');

        if (pattern === 'graphify-out' || pattern === '**/graphify-out') {
            return true;
        }
    }

    return false;
}

/**
 * Graphify must stay local: ignored, untracked, and without a committed
 * merge-driver line from `graphify hook install`.
 * @param {string} targetRoot
 * @returns {string[]} Errors, empty when the repo is clean
 */
export function findGraphifyGitViolations(targetRoot) {
    /** @type {string[]} */
    const errors = [];
    const gitignorePath = path.join(targetRoot, '.gitignore');

    if (!fs.existsSync(gitignorePath)) {
        errors.push(
            '.gitignore is missing (must ignore graphify-out/; local graph, never committed).',
        );
    } else if (
        !ignoresGraphifyOut(normalize(fs.readFileSync(gitignorePath, 'utf8')))
    ) {
        errors.push(
            '.gitignore must ignore graphify-out/ (local graph, never committed).',
        );
    }

    try {
        const tracked = execFileSync(
            'git',
            ['ls-files', '-z', '--', 'graphify-out', 'graphify-out/**'],
            {
                cwd: targetRoot,
                encoding: 'utf8',
                stdio: ['ignore', 'pipe', 'ignore'],
            },
        )
            .split('\0')
            .filter(Boolean);

        if (tracked.length > 0) {
            errors.push(
                `tracked graphify-out path: ${tracked[0]} (local graph, never committed).`,
            );
        }
    } catch {
        // Not a git checkout: nothing can be tracked.
    }

    const gitattributesPath = path.join(targetRoot, '.gitattributes');

    if (fs.existsSync(gitattributesPath)) {
        const gitattributes = normalize(
            fs.readFileSync(gitattributesPath, 'utf8'),
        );

        if (/merge\s*=\s*graphify\b/.test(gitattributes)) {
            errors.push(
                '.gitattributes must not contain merge=graphify (from `graphify hook install`; local only, do not commit).',
            );
        }
    }

    return errors;
}

/**
 * Directory and file names under the frontend roots that are not kebab-case.
 * @param {string} targetRoot
 * @param {string[]} frontendRoots
 */
export function findNonKebabCaseNames(targetRoot, frontendRoots) {
    const offenders = new Set();

    for (const file of listFrontendFiles(targetRoot, frontendRoots)) {
        const root = frontendRoots.find((frontendRoot) =>
            file.startsWith(`${frontendRoot.replace(/\/$/, '')}/`),
        );
        const segments = file
            .slice((root ?? '').length)
            .split('/')
            .filter(Boolean);

        segments.forEach((segment, index) => {
            if (!KEBAB_CASE_NAME.test(segment)) {
                offenders.add(
                    path.posix.join(
                        root ?? '',
                        ...segments.slice(0, index + 1),
                    ),
                );
            }
        });
    }

    return [...offenders];
}

/**
 * Runtime Composer requirements must be represented by name in the package's
 * dependency register; the rationale itself remains a human review.
 * @param {string} targetRoot
 * @returns {string[]} Errors, empty when every runtime requirement is listed
 */
export function findDependencyRegisterViolations(targetRoot) {
    const composerPath = path.join(targetRoot, 'composer.json');

    if (!fs.existsSync(composerPath)) {
        return ['composer.json is missing (required for a Composer package).'];
    }

    const composer = JSON.parse(fs.readFileSync(composerPath, 'utf8'));

    if (
        typeof composer !== 'object' ||
        composer === null ||
        Array.isArray(composer)
    ) {
        return ['composer.json must contain a JSON object.'];
    }

    const requirements = composer.require ?? {};

    if (
        typeof requirements !== 'object' ||
        requirements === null ||
        Array.isArray(requirements)
    ) {
        return ['composer.json "require" must be an object.'];
    }

    const registerPath = path.join(targetRoot, 'docs/dependencies.md');

    if (!fs.existsSync(registerPath)) {
        return [];
    }

    const registerLines = normalize(
        fs.readFileSync(registerPath, 'utf8'),
    ).split('\n');
    const documentedDependencies = new Set();
    let hasDependencyTable = false;
    let isDependencyTable = false;

    for (const registerLine of registerLines) {
        const isTableRow = registerLine.trim().startsWith('|');

        if (!isTableRow) {
            isDependencyTable = false;
            continue;
        }

        const cells = registerLine
            .trim()
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((cell) => cell.trim());

        if (cells[0] === 'Dependency') {
            isDependencyTable = true;
            hasDependencyTable = true;
            continue;
        }

        if (
            isDependencyTable &&
            cells[0] !== undefined &&
            !/^:?-{3,}:?$/.test(cells[0])
        ) {
            const dependencyName = cells[0].replace(/^`|`$/g, '').trim();

            if (dependencyName !== '') {
                documentedDependencies.add(dependencyName);
            }
        }
    }

    if (!hasDependencyTable) {
        return [
            'docs/dependencies.md must contain a Markdown table with "Dependency" as its first column.',
        ];
    }

    return Object.keys(requirements)
        .filter((dependencyName) => !documentedDependencies.has(dependencyName))
        .map(
            (dependencyName) =>
                `"${dependencyName}" in composer.json "require" is missing from docs/dependencies.md.`,
        );
}

/**
 * One predicate for rendering the erasure suite and for removing it again.
 *
 * @param {{ php?: boolean, erasure?: boolean }} config
 * @returns {boolean}
 */
function isErasureSuiteInstalled(config) {
    return config.php === true && config.erasure === true;
}

/**
 * The installed suite proves nothing unless CI runs it, and phpunit.xml can
 * leave it out of an ordinary `vendor/bin/pest` (an `<exclude>`, a suite, a
 * group filter). So a workflow must run the managed `tests/Erasure/run.mjs` as
 * a step of its own: it runs the suite by path and fails unless every check
 * passed. The step must be that command alone, so `|| true` cannot silence it;
 * neither the step nor its job may set `continue-on-error`; and when
 * `qiick-standards.json` lists the repo's `requiredChecks`, one of them must
 * name the job.
 *
 * shortcut: reads the workflow text by indentation, not as YAML, so a job that
 * never runs on pull requests or a matrix leg that skips the step still
 * passes; parse the YAML if a package is found doing that.
 *
 * @param {string} targetRoot
 * @param {{ requiredChecks?: string[] }} config
 * @returns {string[]} Errors, empty when CI runs the suite
 */
export function findErasureCiViolations(targetRoot, config) {
    const stepProblems = [];

    for (const workflowPath of listWorkflowFiles(targetRoot)) {
        const lines = fs.readFileSync(workflowPath, 'utf8').split('\n');

        lines.forEach((line, lineIndex) => {
            if (
                !/^\s*-\s+run:\s*node tests\/Erasure\/run\.mjs\s*$/.test(line)
            ) {
                return;
            }

            const problem = findErasureStepProblem(lines, lineIndex, config);

            if (problem === null) {
                stepProblems.push(null);
            } else {
                stepProblems.push(
                    `${path.relative(targetRoot, workflowPath)}:${lineIndex + 1} ${problem}`,
                );
            }
        });
    }

    if (stepProblems.includes(null)) {
        return [];
    }

    if (stepProblems.length > 0) {
        return stepProblems.map(
            (problem) =>
                `erasure: the \`node tests/Erasure/run.mjs\` step at ${problem}.`,
        );
    }

    return [
        'erasure: no workflow step runs `node tests/Erasure/run.mjs`, so CI would not prove the suite ran. Add `- run: node tests/Erasure/run.mjs` to the job that runs Pest.',
    ];
}

/**
 * Why one `run.mjs` step might not fail CI, or null when it must. Strict on
 * purpose: anything in the job that could tolerate a failure (a
 * `continue-on-error` that is not `false`, in any quoting, a `set +e`, a
 * custom shell, an `if:` on the step) rejects it, and the job's name must be
 * one of `requiredChecks` exactly (a `${{ }}` in it matches one matrix value).
 *
 * @param {string[]} lines the workflow's lines
 * @param {number} stepIndex the step's `- run:` line
 * @param {{ requiredChecks?: string[] }} config
 * @returns {string | null}
 */
function findErasureStepProblem(lines, stepIndex, config) {
    const indentOf = (line) => line.search(/\S/);
    const isCode = (line) => line.trim() !== '' && !line.trim().startsWith('#');
    const keyPattern = (key) =>
        new RegExp(`^\\s*(?:-\\s+)?["']?${key}["']?\\s*:\\s*(.*)$`);
    const stepIndent = indentOf(lines[stepIndex]);
    const stepEnd = lines.findIndex(
        (line, index) =>
            index > stepIndex && isCode(line) && indentOf(line) <= stepIndent,
    );
    const stepLines = lines.slice(
        stepIndex + 1,
        stepEnd === -1 ? lines.length : stepEnd,
    );

    if (stepLines.some((line) => isCode(line) && keyPattern('if').test(line))) {
        return 'has an if: that can skip it';
    }

    const jobStart = lines
        .slice(0, stepIndex)
        .findLastIndex((line) => /^ {2}["']?[\w-]+["']?:\s*$/.test(line));
    const jobEnd = lines.findIndex(
        (line, index) =>
            index > jobStart && /^ {0,2}\S/.test(line) && isCode(line),
    );
    const jobLines = lines.slice(
        jobStart,
        jobEnd === -1 ? lines.length : jobEnd,
    );
    // The workflow-level `defaults:` can set the shell of every job.
    const scannedLines = [
        ...jobLines,
        ...lines.filter(
            (line) => /^\s+shell\s*:/.test(line) && indentOf(line) < 4,
        ),
    ].filter(isCode);
    const isTolerated = scannedLines.some((line) => {
        const continueOnError = line.match(keyPattern('continue-on-error'));

        return (
            (continueOnError !== null &&
                !/^["']?false["']?\s*(?:#.*)?$/.test(continueOnError[1])) ||
            /set\s+\+e/.test(line) ||
            keyPattern('shell').test(line)
        );
    });

    if (isTolerated) {
        return 'is in a job that can tolerate its failure (continue-on-error, set +e or a custom shell)';
    }

    const requiredChecks = config.requiredChecks ?? [];
    const jobKey = jobLines[0]?.trim().replace(/["':]/g, '') ?? '';
    const jobName =
        jobLines
            .find((line) => /^ {4}name\s*:/.test(line))
            ?.replace(/^ {4}name\s*:\s*/, '')
            .replace(/^["']|["']\s*$/g, '')
            .trim() || jobKey;
    const jobNamePattern = new RegExp(
        `^${jobName
            .split(/\$\{\{.*?\}\}/)
            .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
            .join('[^/]+')}$`,
    );

    if (
        requiredChecks.length > 0 &&
        !requiredChecks.some((check) => jobNamePattern.test(check))
    ) {
        return `is in the job "${jobName}", which is not one of requiredChecks in qiick-standards.json`;
    }

    return null;
}

/**
 * The synced, never hand-edited files of the erasure suite, as repo paths.
 *
 * @returns {string[]}
 */
function managedErasurePaths() {
    const erasureRoot = path.join(standardsRoot, 'php/erasure');

    return listFilesRecursive(erasureRoot)
        .map((absolutePath) =>
            path.relative(erasureRoot, absolutePath).split(path.sep).join('/'),
        )
        .filter((relativePath) => relativePath !== 'fixture.php')
        .map((relativePath) => `tests/Erasure/${relativePath}`);
}

/**
 * Whether CHANGELOG.md has a stable `## [X.Y.Z]` section with X >= 1: the repo
 * has released 1.0, or its release PR is preparing it. The changelog, not the
 * tags, because CI checks out without tags.
 *
 * @param {string} targetRoot
 * @returns {boolean}
 */
function hasStableMajorRelease(targetRoot) {
    const changelogPath = path.join(targetRoot, 'CHANGELOG.md');

    if (!fs.existsSync(changelogPath)) {
        return false;
    }

    return /^## \[v?[1-9]\d*\.\d+\.\d+\]/m.test(
        fs.readFileSync(changelogPath, 'utf8'),
    );
}

/**
 * Check the complete AGENTS.md that agents load. The sync preserves repo-owned
 * text so a budget failure cannot discard instructions during adoption.
 * @param {string} targetRoot
 * @param {string} agents
 * @param {string[]} warnings
 * @returns {string[]}
 */
function findAgentInstructionViolations(targetRoot, agents, warnings) {
    const messages = [];
    const size = fs.statSync(path.join(targetRoot, 'AGENTS.md')).size;

    if (size > AGENT_INSTRUCTIONS_MAX_BYTES) {
        messages.push(
            `AGENTS.md: ${size} bytes exceeds the ${AGENT_INSTRUCTIONS_MAX_BYTES}-byte limit. Move task-specific rules to docs/agents/.`,
        );
    } else if (size >= AGENT_INSTRUCTIONS_TARGET_BYTES) {
        warnings.push(
            `AGENTS.md: ${size} bytes is at or above the ${AGENT_INSTRUCTIONS_TARGET_BYTES}-byte target. Move task-specific rules to docs/agents/.`,
        );
    }

    const blockRange = findBlock(agents);
    // Managed topics are already covered by the per-file drift check.
    const localInstructions = blockRange
        ? agents.slice(0, blockRange.start) + agents.slice(blockRange.end)
        : agents;
    const linkedTopics = new Set(
        Array.from(
            localInstructions.matchAll(AGENT_TOPIC_LINK),
            ([, topic]) => topic,
        ),
    );

    for (const topic of linkedTopics) {
        const topicPath = path.join(targetRoot, topic);
        const topicFile = fs.statSync(topicPath, { throwIfNoEntry: false });

        if (!topicFile?.isFile()) {
            messages.push(`AGENTS.md: linked topic ${topic} is missing.`);
        } else if (fs.readFileSync(topicPath, 'utf8').trim() === '') {
            messages.push(`AGENTS.md: linked topic ${topic} is empty.`);
        }
    }

    return messages;
}

/**
 * @param {string} targetRoot
 * @param {{ isCheck: boolean, catalogue?: PatternCatalogue, warnings?: string[] }} options - `warnings` collects non-blocking findings in check mode
 * @returns {string[]} Errors (check mode) or written paths (sync mode)
 * @throws {Error} In sync mode, when `patterns` names an unknown pattern or variant
 */
export {
    findBlock,
    findBlockBegins,
    hasInvalidManagedBlockDelimiters,
    hasMissingRepositoryOwnedBlockSeparators,
    hasMultipleManagedBlocks,
    hasStrayClosingDelimiter,
};

export function syncStandards(
    targetRoot,
    { isCheck, catalogue = readPatternCatalogue(), warnings = [] },
) {
    const configPath = path.join(targetRoot, CONFIG_FILE);

    if (!fs.existsSync(configPath)) {
        throw new Error(`${CONFIG_FILE} is missing in ${targetRoot}.`);
    }

    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

    // A warning while packages turn the erasure suite on one by one, and an
    // error from 1.0 on: the 1.0 release PR cannot pass without the decision,
    // and an exemption (`"erasure": false`) only counts with its reason written down.
    const hasErasureExemptReason =
        typeof config.erasureExemptReason === 'string' &&
        config.erasureExemptReason.trim() !== '';
    const erasureDecisionMessage =
        !isCheck || config.package !== true
            ? null
            : typeof config.erasure !== 'boolean'
              ? `erasure: this package has not opted in yet. Set "erasure": true in ${CONFIG_FILE} in the PR that adds its eraser, or "erasure": false with an "erasureExemptReason" if it holds no personal data (docs/agents/erasure.md).`
              : config.erasure === false && !hasErasureExemptReason
                ? `erasure: "erasure": false needs an "erasureExemptReason" in ${CONFIG_FILE} that says why the package holds no personal data (docs/agents/erasure.md).`
                : null;
    const isErasureDecisionRequired =
        erasureDecisionMessage !== null && hasStableMajorRelease(targetRoot);

    if (erasureDecisionMessage !== null && !isErasureDecisionRequired) {
        warnings.push(erasureDecisionMessage);
    }

    const patternErrors = validatePatterns(config, catalogue);

    if (patternErrors.length > 0) {
        if (!isCheck) {
            throw new Error(patternErrors.join('\n'));
        }

        return patternErrors;
    }

    /** @type {string[]} */
    const messages = isErasureDecisionRequired
        ? [`${erasureDecisionMessage} Required from 1.0.0 on.`]
        : [];

    // The suite is PHP: an opt-in without "php": true would install nothing and pass.
    if (config.erasure === true && config.php !== true) {
        const message = `erasure: "erasure": true needs "php": true in ${CONFIG_FILE}; without it the suite is never installed.`;

        if (!isCheck) {
            throw new Error(message);
        }

        messages.push(message);
    }

    for (const output of renderOutputs(config, catalogue)) {
        const absolutePath = path.join(targetRoot, output.path);
        const hasFile = fs.existsSync(absolutePath);
        const existing = hasFile
            ? normalize(fs.readFileSync(absolutePath, 'utf8'))
            : '';

        if (output.kind === 'template') {
            if (!hasFile && !isCheck) {
                fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
                fs.writeFileSync(absolutePath, output.content);
                messages.push(output.path);
            }

            if (!hasFile && isCheck) {
                messages.push(`${output.path} is missing.`);
            }

            continue;
        }

        if (isCheck) {
            if (!hasFile) {
                messages.push(`${output.path} is missing.`);
                continue;
            }

            if (output.kind === 'file' && existing !== output.content) {
                messages.push(`${output.path} differs from the standards.`);
            }

            if (output.kind === 'block') {
                const range = findBlock(existing);

                if (existing.includes('<laravel-boost-guidelines>')) {
                    messages.push(
                        `${output.path}: move the Laravel Boost guidelines to docs/agents/laravel-boost.md and link to it from AGENTS.md before Laravel work.`,
                    );
                }

                if (!range) {
                    messages.push(
                        `${output.path} has no qiick-standards block.`,
                    );
                } else if (hasInvalidManagedBlockDelimiters(existing)) {
                    messages.push(
                        `${output.path} must contain exactly one qiick-standards block.`,
                    );
                } else if (
                    hasMissingRepositoryOwnedBlockSeparators(existing, range)
                ) {
                    messages.push(
                        `${output.path}: repository-owned Markdown must be separated from the qiick-standards block by a blank line.`,
                    );
                } else if (
                    existing.slice(range.start, range.end) !== output.content
                ) {
                    messages.push(
                        `${output.path}: the qiick-standards block differs from the standards (edit outside the block only).`,
                    );
                }
            }

            if (output.path === 'AGENTS.md') {
                messages.push(
                    ...findAgentInstructionViolations(
                        targetRoot,
                        existing,
                        warnings,
                    ),
                );
            }

            continue;
        }

        const content =
            output.kind === 'block'
                ? withBlock(existing, output.content)
                : output.content;

        if (content !== existing) {
            fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
            fs.writeFileSync(absolutePath, content);
            messages.push(output.path);
        }
    }

    // A package that opts out loses the managed erasure suite; its own
    // fixture.php stays, since Pest runs only *Test.php files.
    if (!isErasureSuiteInstalled(config)) {
        for (const managedPath of managedErasurePaths()) {
            const absolutePath = path.join(targetRoot, managedPath);

            if (!fs.existsSync(absolutePath)) {
                continue;
            }

            if (isCheck) {
                messages.push(
                    `${managedPath} belongs to the erasure suite, which this repo has not opted in to.`,
                );
            } else {
                fs.rmSync(absolutePath);
                messages.push(managedPath);
            }
        }

        const supportDirectory = path.join(targetRoot, 'tests/Erasure/Support');

        if (
            !isCheck &&
            fs.existsSync(supportDirectory) &&
            fs.readdirSync(supportDirectory).length === 0
        ) {
            fs.rmdirSync(supportDirectory);
        }
    }

    if (isCheck) {
        const boostPath = path.join(targetRoot, 'boost.json');

        // Boost 2.10.4 keeps the stored guideline selection on a skills-only
        // install with explicit flags. The updater reads that stored value.
        if (
            fs.existsSync(boostPath) &&
            JSON.parse(fs.readFileSync(boostPath, 'utf8'))?.guidelines !== false
        ) {
            messages.push(
                'boost.json: set "guidelines": false before running boost:install or boost:update.',
            );
        }

        if (config.package) {
            messages.push(...findDependencyRegisterViolations(targetRoot));
        }

        for (const name of findNonKebabCaseNames(
            targetRoot,
            config.frontendRoots ?? [],
        )) {
            messages.push(
                `${name} is not kebab-case (frontend files and directories are kebab-case on disk).`,
            );
        }

        messages.push(...findGraphifyGitViolations(targetRoot));

        if (config.package === true) {
            messages.push(...findPackageMatrixViolations(targetRoot));
        }

        if (config.app === true) {
            messages.push(
                ...findBrowserOriginViolations(targetRoot, {
                    frontendRoots: config.frontendRoots,
                }).map((error) => `F47 browser origins: ${error}`),
            );
        }

        // Conventions a repo has not adopted yet (F36–F45) warn instead of failing.
        messages.push(
            ...findConventionViolations(targetRoot, config, { warnings }),
        );
        warnings.push(...reportDependencyBaseline(targetRoot, config));

        if (config.fleetSecurity) {
            const { errors, warnings } = findFleetSecurityViolations(
                targetRoot,
                config.fleetSecurity,
            );
            messages.push(...errors);

            for (const warning of warnings) {
                console.warn(`::warning::${warning}`);
            }
        }

        if (isErasureSuiteInstalled(config)) {
            messages.push(...findErasureCiViolations(targetRoot, config));
        }
    }

    return messages;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const targetFlag = process.argv.indexOf('--target');
    const targetRoot = path.resolve(
        targetFlag === -1 ? process.cwd() : process.argv[targetFlag + 1],
    );
    const isCheck = process.argv.includes('--check');
    /** @type {string[]} */
    const warnings = [];
    const messages = syncStandards(targetRoot, { isCheck, warnings });

    for (const warning of warnings) {
        // GitHub Actions shows `::warning::` lines as annotations on the run.
        console.warn(
            process.env.GITHUB_ACTIONS === 'true'
                ? `::warning::${warning}`
                : `warning: ${warning}`,
        );
    }

    if (isCheck && messages.length > 0) {
        console.error(`check-standards:\n\n${messages.join('\n')}`);
        console.error(
            '\nRun the sync from an app-ui checkout at the ref in qiick-standards.json:\n    node <app-ui>/scripts/sync-standards.mjs --target .\nRepo-specific rules go outside the managed blocks, in tests/Arch/naming-architecture.php, or in their own files.',
        );
        process.exit(1);
    }

    console.log(
        isCheck
            ? 'check-standards: ok'
            : messages.length > 0
              ? `sync-standards: wrote ${messages.join(', ')}`
              : 'sync-standards: up to date',
    );
}
