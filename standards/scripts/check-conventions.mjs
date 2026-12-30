#!/usr/bin/env node
/**
 * Static checks of the qiick fleet conventions (`standards/rules/conventions.md`,
 * decision of 2026-11-24). Node 20+, no dependencies.
 *
 *     node check-conventions.mjs [--target <repo root>]
 *
 * A repo adopts the checks by adding a `conventions` object to
 * `qiick-standards.json`; until then nothing runs, so a repo that has not
 * aligned yet stays green. `scripts/sync-standards.mjs --check` calls it.
 *
 *     "conventions": {
 *         "divergences": {
 *             "F5": { "reason": "…", "decision": "knowledge/decisions/…", "review_by": "YYYY-MM-DD" }
 *         }
 *     }
 *
 * Each check reads source text, so it proves the shape and not the behaviour:
 * the behaviour of a convention is proved by the repo's own tests or the fleet
 * conformance suite, as the rule page says per convention. A divergence skips
 * its check; it must carry a reason, a decision and a review date that has not
 * passed, and it fails once the check would pass without it (stale).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findDateInputViolations } from './check-date-inputs.mjs';
import { findDisclosureToggleViolations } from './check-disclosure-toggles.mjs';
import {
    attestationStepKinds,
    hasWorkflowEventValue,
} from './check-fleet-security.mjs';
import { findNativeSelectViolations } from './check-native-select.mjs';
import { findNewPasswordInputViolations } from './check-new-password-inputs.mjs';
import {
    findSelectionBarOverrideViolations,
    findSelectionBarViolations,
} from './check-selection-bars.mjs';

const standardsRoot = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    '..',
);

/** Every convention id, including the security checks in check-fleet-security.mjs. */
export const CONVENTION_IDS = Array.from(
    { length: 46 },
    (_unused, index) => `F${index + 1}`,
).concat('F48', 'F49', 'F50', 'F51', 'F52', 'F55', 'F57', 'F63'); // F47 uses the browser origin allowlist; F53–F54 and F56, F58–F62 are documented elsewhere.

const PRODUCT_UI_CONVENTION_IDS = new Set([
    'F48',
    'F49',
    'F50',
    'F51',
    'F52',
    'F63',
]);

/**
 * Conventions added on 2026-11-29 (F51 on 2026-12-08, F52 on 2026-12-12, F55 on
 * 2026-12-13, F57 on 2026-12-15, F63 on 2026-12-25) that a repo adopts one by one: until it lists
 * an id in `conventions.adopted`, or until the date below, their findings are
 * warnings, so a standards pin bump never fails on a convention the bump did
 * not set out to adopt.
 */
const STAGED_CONVENTION_IDS = new Set([
    'F36',
    'F37',
    'F38',
    'F39',
    'F40',
    'F41',
    'F42',
    'F43',
    'F44',
    'F45',
    'F51',
    'F52',
    'F55',
    'F57',
    'F63',
]);
const STAGED_CONVENTIONS_ENFORCED_FROM = '2027-03-01';

/**
 * robots.txt user-agent tokens for F55 (docs/ai-readable-docs.md).
 * Verified against vendor docs on 2026-12-13.
 */
export const AI_RETRIEVAL_USER_AGENTS = [
    'OAI-SearchBot',
    'ChatGPT-User',
    'Claude-SearchBot',
    'Claude-User',
    'Claude-Agent',
    'PerplexityBot',
    'Perplexity-User',
    'Applebot',
    'Googlebot',
    // Allowed until Google ships __usage_ai-training (early 2027); Disallow also stops Gemini grounding.
    'Google-Extended',
];

/** Training crawlers and training-control tokens that must Disallow: /. */
export const AI_TRAINING_USER_AGENTS = [
    'GPTBot',
    'ClaudeBot',
    'CCBot',
    'Applebot-Extended',
];

/** Static properties a framework or library reads as configuration, never written at runtime. */
const FRAMEWORK_STATIC_PROPERTIES = new Set(['$wrap', '$objectClasses']);
/** Words in a command name or class name that mean the command deletes data. */
const DELETING_COMMAND = /prune|purge|delete|cleanup|clean-up|erase|forget/i;
/** Commands that remove expired data on a schedule (F9). */
const RETENTION_COMMAND = /prune|purge/i;
/** Columns holding an instant in the future: `dateTime`, never MySQL `TIMESTAMP` (2038, session time zone). */
const FUTURE_INSTANT_COLUMN =
    /^(?:expires_at|.+_expires_at|.+_until|next_.+_at|scheduled_(?:for|at)|due_at)$/;
/** Log context keys that carry personal data or secrets (F10). */
const FORBIDDEN_LOG_KEYS = new Set([
    'access_token',
    'api_key',
    'authorization',
    'client_secret',
    'cookie',
    'email',
    'id_token',
    'ip',
    'ip_address',
    'password',
    'phone',
    'plaintext',
    'refresh_token',
    'secret',
    'token',
    'user_agent',
]);
/** Spellings of the standard log keys that drift (F10): wrong spelling => standard key. */
const NON_STANDARD_LOG_KEYS = {
    requestid: 'request_id',
    req_id: 'request_id',
    x_request_id: 'request_id',
    organization_id: 'organisation_id',
    org_id: 'organisation_id',
    tenant_id: 'organisation_id',
    publicid: 'public_id',
    uuid: 'public_id',
};
/** `.env.example` variables that hold a secret (F20). */
const SECRET_VARIABLE =
    /^([A-Z][A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD|DSN)(?:_ID)?)=/gm;
/** A call of the reusable signed tag check (F23). */
const SIGNED_TAG_WORKFLOW =
    /uses:\s*qiick-io\/app-ui\/\.github\/workflows\/signed-tag\.yml@/;
/** Days between two restore drills once a product has a stable release (F22). */
const RESTORE_DRILL_INTERVAL_DAYS = 92;
const SNAKE_CASE = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * @typedef {{ id: string, title: string, appliesTo: ('package' | 'app')[], run: (repo: RepoSnapshot) => string[] }} ConventionCheck
 * @typedef {{
 *     root: string,
 *     kind: 'package' | 'app',
 *     repoName: string,
 *     shortName: string,
 *     sourceFiles: { path: string, text: string }[],
 *     testFiles: { path: string, text: string }[],
 *     migrationFiles: { path: string, text: string }[],
 *     configFiles: { path: string, text: string }[],
 *     scheduleFiles: { path: string, text: string }[],
 *     hasUi: boolean,
 *     isPublicSite?: boolean,
 *     today?: string,
 *     isAlignmentReport?: boolean,
 * }} RepoSnapshot
 */

/**
 * @param {string} directory
 * @param {RegExp} namePattern
 * @returns {string[]} Absolute paths, sorted
 */
function listFiles(directory, namePattern) {
    if (!fs.existsSync(directory)) {
        return [];
    }

    /** @type {string[]} */
    const found = [];

    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const entryPath = path.join(directory, entry.name);

        if (entry.isDirectory() && entry.name !== 'vendor') {
            found.push(...listFiles(entryPath, namePattern));
        } else if (entry.isFile() && namePattern.test(entry.name)) {
            found.push(entryPath);
        }
    }

    return found.sort();
}

/**
 * PHP without comments, so a docblock example never counts as code. Strings
 * are left alone; `//` inside a URL string survives because only `//` at the
 * start of a line's code or after whitespace starts a comment here.
 * @param {string} text
 */
export function stripPhpComments(text) {
    return text
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|\s)(?:\/\/|#(?!\[)).*$/gm, '$1');
}

/**
 * @param {string} root
 * @param {string[]} relativeDirectories
 * @param {string} rootForNames
 */
function readPhpFiles(root, relativeDirectories, rootForNames) {
    return relativeDirectories.flatMap((relativeDirectory) =>
        listFiles(path.join(root, relativeDirectory), /\.php$/).map(
            (absolutePath) => ({
                path: path.relative(rootForNames, absolutePath),
                text: stripPhpComments(fs.readFileSync(absolutePath, 'utf8')),
            }),
        ),
    );
}

/**
 * The repo as the checks see it.
 * @param {string} targetRoot
 * @param {{ package?: boolean, app?: boolean, uiPreset?: string }} config
 * @returns {RepoSnapshot}
 */
export function readRepo(targetRoot, config) {
    const composerPath = path.join(targetRoot, 'composer.json');
    const composerName = fs.existsSync(composerPath)
        ? String(JSON.parse(fs.readFileSync(composerPath, 'utf8')).name ?? '')
        : '';
    const repoName = composerName.split('/').pop() ?? '';
    const kind = config.package === true ? 'package' : 'app';
    // qiick/laravel-http-basics => http-basics; qiick/externa-core => externa.
    const shortName =
        kind === 'package'
            ? repoName.replace(/^laravel-/, '')
            : repoName.replace(/-(?:core|app)$/, '');
    const sourceDirectory = kind === 'package' ? 'src' : 'app';

    return {
        root: targetRoot,
        kind,
        hasUi: typeof config.uiPreset === 'string',
        repoName,
        shortName,
        sourceFiles: readPhpFiles(targetRoot, [sourceDirectory], targetRoot),
        testFiles: readPhpFiles(targetRoot, ['tests'], targetRoot),
        migrationFiles: readPhpFiles(
            targetRoot,
            ['database/migrations'],
            targetRoot,
        ),
        configFiles: readPhpFiles(targetRoot, ['config'], targetRoot),
        // An app schedules in routes/console.php or bootstrap/app.php.
        scheduleFiles: ['routes/console.php', 'bootstrap/app.php']
            .map((relativePath) => path.join(targetRoot, relativePath))
            .filter((absolutePath) => fs.existsSync(absolutePath))
            .map((absolutePath) => ({
                path: path.relative(targetRoot, absolutePath),
                text: stripPhpComments(fs.readFileSync(absolutePath, 'utf8')),
            })),
    };
}

/**
 * The text between the bracket at `openIndex` (`(` or `{`) and its partner.
 * @param {string} text
 * @param {number} openIndex - Index of `(` or `{`
 */
function balancedArguments(text, openIndex) {
    const opening = text[openIndex];
    const closing = opening === '{' ? '}' : ')';
    let depth = 0;

    for (let index = openIndex; index < text.length; index++) {
        if (text[index] === opening) {
            depth++;
        } else if (text[index] === closing) {
            depth--;

            if (depth === 0) {
                return text.slice(openIndex + 1, index);
            }
        }
    }

    return text.slice(openIndex + 1);
}

/**
 * Number of top-level arguments in an argument list (`'a', ['b', 'c']` => 2).
 * @param {string} argumentText
 */
function countArguments(argumentText) {
    if (argumentText.trim() === '') {
        return 0;
    }

    let depth = 0;
    let count = 1;

    for (const character of argumentText) {
        if ('([{'.includes(character)) {
            depth++;
        } else if (')]}'.includes(character)) {
            depth--;
        } else if (character === ',' && depth === 0) {
            count++;
        }
    }

    // A trailing comma does not add an argument.
    return /,\s*$/.test(argumentText) ? count - 1 : count;
}

/** PostgreSQL's identifier limit (MySQL's is 64): a longer generated name is silently cut. */
const MAX_INDEX_NAME_LENGTH = 63;

/**
 * The names Laravel generates for indexes declared without one, on tables
 * named by a literal (`Schema::create('table', …)`); a configurable table name
 * is skipped, since its length is only known at install time.
 * @param {string} migrationText
 * @returns {string[]}
 */
export function generatedIndexNames(migrationText) {
    /** @type {string[]} */
    const names = [];
    let tableName = null;

    for (const statement of migrationText.split(';')) {
        const schemaCall = statement.match(
            /Schema::(?:connection\([^)]*\)->)?(?:create|table)\(\s*(?:(['"])(\w+)\1|[^,]+)/,
        );

        if (schemaCall) {
            tableName = schemaCall[2] ?? null;
        }

        if (tableName === null) {
            continue;
        }

        for (const match of statement.matchAll(
            /->(index|unique|fullText|spatialIndex)\(/g,
        )) {
            const argumentText = balancedArguments(
                statement,
                (match.index ?? 0) + match[0].length - 1,
            );

            if (countArguments(argumentText) >= 2) {
                continue;
            }

            // `->unique()` as a column modifier indexes the column the chain defines.
            const columns =
                argumentText.trim() === ''
                    ? [statement.match(/\$table->\w+\(\s*['"](\w+)['"]/)?.[1]]
                    : [...argumentText.matchAll(/['"](\w+)['"]/g)].map(
                          (columnMatch) => columnMatch[1],
                      );

            if (columns.length === 0 || columns.includes(undefined)) {
                continue;
            }

            names.push(
                `${tableName}_${columns.join('_')}_${match[1].toLowerCase()}`,
            );
        }
    }

    return names;
}

/**
 * Artisan commands declared in the source: name, options text and file.
 * @param {RepoSnapshot} repo
 */
export function findCommands(repo) {
    /** @type {{ name: string, signature: string, file: string, text: string }[]} */
    const commands = [];

    for (const file of repo.sourceFiles) {
        const signature =
            file.text.match(/\$signature\s*=\s*(['"])([\s\S]*?)\1\s*;/)?.[2] ??
            // Symfony's #[AsCommand(name: …)] and Laravel 13's #[Signature('…')].
            file.text.match(
                /#\[(?:AsCommand\(\s*name:\s*|Signature\(\s*)(['"])([\s\S]+?)\1/,
            )?.[2];

        if (signature) {
            commands.push({
                name: signature.trim().split(/\s+/)[0],
                signature,
                file: file.path,
                text: file.text,
            });
        }
    }

    return commands;
}

/** @type {ConventionCheck[]} */
export const CONVENTION_CHECKS = [
    {
        id: 'F1',
        title: 'published config named after the package',
        appliesTo: ['package'],
        run: (repo) =>
            fs.existsSync(path.join(repo.root, `config/${repo.shortName}.php`))
                ? []
                : [`config/${repo.shortName}.php is missing.`],
    },
    {
        id: 'F2',
        title: 'package deploy check and live schema regression test',
        appliesTo: ['package'],
        run: (repo) => {
            const commandName = `${repo.shortName}:check`;
            const command = findCommands(repo).find(
                (candidate) => candidate.name === commandName,
            );

            if (!command) {
                return [
                    `no \`${commandName}\` command (validates the config and the environment for a deploy).`,
                ];
            }

            const hasSchema =
                repo.migrationFiles.length > 0 ||
                fs.existsSync(path.join(repo.root, 'docs/reference-schema.md'));

            if (!hasSchema) {
                return [];
            }

            // This static gate locates the proof. The test runner verifies
            // that the real altered schema makes the check fail.
            const hasSchemaValidationTest = repo.testFiles.some(
                ({ path: file, text }) =>
                    file.endsWith('Test.php') &&
                    /(?:->group|Group)\(\s*['"]schema-validation['"]/.test(
                        text,
                    ) &&
                    /(?:Schema::(?:create|table|drop|rename)\w*|DB::(?:statement|unprepared))\(/.test(
                        text,
                    ) &&
                    (text.includes(`'${commandName}'`) ||
                        text.includes(`"${commandName}"`)) &&
                    /->(?:assertFailed\(\)|assertExitCode\(1\)|toBe\(1\))/.test(
                        text,
                    ),
            );

            return hasSchemaValidationTest
                ? []
                : [
                      `${commandName} needs a schema-validation group test that modifies the live schema and asserts a failing exit code.`,
                  ];
        },
    },
    {
        id: 'F3',
        title: 'a disabled feature is tested',
        appliesTo: ['package'],
        run: (repo) => {
            const config = repo.configFiles.find(
                (file) => file.path === `config/${repo.shortName}.php`,
            );

            if (!config || !/['"]enabled['"]\s*=>/.test(config.text)) {
                return [];
            }

            const hasDisabledTest = repo.testFiles.some((file) =>
                /enabled['"]\s*(?:=>|,)\s*false/.test(file.text),
            );

            return hasDisabledTest
                ? []
                : [
                      `config/${repo.shortName}.php has an \`enabled\` switch but no test sets one to false (prove that a disabled feature registers no route, listener or binding).`,
                  ];
        },
    },
    {
        id: 'F4',
        title: 'no static state',
        appliesTo: ['package', 'app'],
        run: (repo) =>
            repo.sourceFiles
                .filter((file) => !file.path.includes('/Testing/'))
                .flatMap((file) =>
                    [
                        ...file.text.matchAll(
                            /\b(?:(?:private|protected|public)\s+)?static\s+(?!function\b|fn\b|readonly\b)(?:\??[\w\\|]+\s+)?(\$\w+)/gm,
                        ),
                    ]
                        .map((match) => match[1])
                        .filter(
                            (variableName) =>
                                !FRAMEWORK_STATIC_PROPERTIES.has(variableName),
                        )
                        .map(
                            (variableName) =>
                                `${file.path}: static property or variable ${variableName} keeps state across requests and jobs under Octane and long-running workers.`,
                        ),
                ),
    },
    {
        id: 'F5',
        title: 'event classes end with `Event`',
        appliesTo: ['package', 'app'],
        run: (repo) =>
            repo.sourceFiles
                .filter(
                    (file) =>
                        /(^|\/)Events\/[^/]+\.php$/.test(file.path) &&
                        /\bclass\s+\w/.test(file.text),
                )
                .filter((file) => !/Event\.php$/.test(file.path))
                .map(
                    (file) =>
                        `${file.path}: event class name does not end with \`Event\`.`,
                ),
    },
    {
        id: 'F6',
        title: '`<name>:<verb>` commands, `--dry-run` on deleting commands',
        appliesTo: ['package', 'app'],
        run: (repo) => {
            const namePattern = new RegExp(
                `^${repo.shortName}:[a-z0-9]+(?:-[a-z0-9]+)*$`,
            );

            return findCommands(repo).flatMap((command) => [
                ...(namePattern.test(command.name)
                    ? []
                    : [
                          `${command.file}: command \`${command.name}\` is not \`${repo.shortName}:<verb>\` (one namespace, kebab-case verb).`,
                      ]),
                ...(DELETING_COMMAND.test(command.name) &&
                !/\{\s*--dry-run|['"]dry-run['"]/.test(command.text)
                    ? [
                          `${command.file}: command \`${command.name}\` deletes data without a \`--dry-run\` option.`,
                      ]
                    : []),
            ]);
        },
    },
    {
        id: 'F7',
        title: 'environment variables carry the package prefix',
        appliesTo: ['package'],
        run: (repo) => {
            const prefix = `${repo.shortName.toUpperCase().replace(/-/g, '_')}_`;

            return repo.configFiles.flatMap((file) =>
                [...file.text.matchAll(/env\(\s*['"]([A-Z0-9_]+)['"]/g)]
                    .map((match) => match[1])
                    // The framework's own variables may be read as a fallback.
                    .filter(
                        (name) =>
                            !name.startsWith(prefix) &&
                            !name.startsWith('APP_'),
                    )
                    .map(
                        (name) =>
                            `${file.path}: env('${name}') does not start with ${prefix}.`,
                    ),
            );
        },
    },
    {
        id: 'F8',
        title: 'standard columns and stable index names',
        appliesTo: ['package', 'app'],
        run: (repo) =>
            repo.migrationFiles
                .flatMap((file) => {
                    /** @type {string[]} */
                    const errors = [];

                    for (const indexName of generatedIndexNames(file.text)) {
                        if (indexName.length > MAX_INDEX_NAME_LENGTH) {
                            errors.push(
                                `${file.path}: generated index name \`${indexName}\` is ${indexName.length} characters; PostgreSQL truncates past ${MAX_INDEX_NAME_LENGTH} and MySQL refuses past 64: pass an explicit name.`,
                            );
                        }
                    }

                    for (const match of file.text.matchAll(
                        /->(\w+)\(\s*['"](organi[sz]ation_id|public_id)['"]/g,
                    )) {
                        const [, method, column] = match;

                        if (column === 'organization_id') {
                            errors.push(
                                `${file.path}: \`organization_id\` is spelled \`organisation_id\` in the fleet.`,
                            );
                        } else if (
                            !/^(?:uuid|foreignUuid|dropColumn|index|unique)$/.test(
                                method,
                            )
                        ) {
                            errors.push(
                                `${file.path}: \`${column}\` is ->${method}(), not a UUID column.`,
                            );
                        }
                    }

                    for (const match of file.text.matchAll(
                        /->(timestamp|timestampTz)\(\s*['"](\w+)['"]/g,
                    )) {
                        if (FUTURE_INSTANT_COLUMN.test(match[2])) {
                            errors.push(
                                `${file.path}: \`${match[2]}\` holds a future instant: ->dateTime(), not ->${match[1]}().`,
                            );
                        }
                    }

                    for (const match of file.text.matchAll(
                        /->jsonb?\(\s*['"](meta|meta_data|extra|extras|extra_data)['"]/g,
                    )) {
                        errors.push(
                            `${file.path}: the free-form JSON column is \`metadata\`, not \`${match[1]}\`.`,
                        );
                    }

                    return errors;
                })
                .concat(findForeignKeyIndexTestViolations(repo)),
    },
    {
        id: 'F9',
        title: 'retention commands: chunked, dry run, scheduled daily on one server',
        appliesTo: ['package', 'app'],
        run: (repo) => {
            const scheduleStatements = [
                ...repo.sourceFiles,
                ...repo.scheduleFiles,
            ].flatMap((file) =>
                file.text
                    .split(';')
                    .filter((statement) => /->onOneServer\(\)/.test(statement)),
            );

            return findCommands(repo)
                .filter((command) => RETENTION_COMMAND.test(command.name))
                .flatMap((command) => [
                    ...(/chunkById|lazyById|->chunk\(|->limit\(|->take\(/.test(
                        command.text,
                    )
                        ? []
                        : [
                              `${command.file}: \`${command.name}\` deletes in one statement; delete in chunks (chunkById / limit) so a large backlog never locks the table.`,
                          ]),
                    ...(scheduleStatements.some(
                        (statement) =>
                            statement.includes(`'${command.name}`) ||
                            statement.includes(
                                `${path.basename(command.file, '.php')}::class`,
                            ),
                    )
                        ? []
                        : [
                              `${command.file}: \`${command.name}\` is not scheduled ->onOneServer() (at least daily) by the ${repo.kind === 'package' ? 'service provider' : 'app'}.`,
                          ]),
                ]);
        },
    },
    {
        id: 'F10',
        title: 'structured log keys, no personal data or secrets',
        appliesTo: ['package', 'app'],
        run: (repo) =>
            repo.sourceFiles.flatMap((file) => {
                /** @type {string[]} */
                const errors = [];

                for (const match of file.text.matchAll(
                    /(?:Log::|logger\(\)->|\$(?:this->)?logger->)(?:debug|info|notice|warning|error|critical|alert|emergency|log|withContext|shareContext)\(/g,
                )) {
                    const callText = balancedArguments(
                        file.text,
                        (match.index ?? 0) + match[0].length - 1,
                    );

                    for (const keyMatch of callText.matchAll(
                        /['"]([A-Za-z_][\w.-]*)['"]\s*=>/g,
                    )) {
                        const key = keyMatch[1];
                        const standardKey =
                            NON_STANDARD_LOG_KEYS[key.toLowerCase()];

                        if (FORBIDDEN_LOG_KEYS.has(key.toLowerCase())) {
                            errors.push(
                                `${file.path}: log context key \`${key}\` carries personal data or a secret.`,
                            );
                        } else if (standardKey) {
                            errors.push(
                                `${file.path}: log context key \`${key}\` is \`${standardKey}\` in the fleet.`,
                            );
                        } else if (!SNAKE_CASE.test(key)) {
                            errors.push(
                                `${file.path}: log context key \`${key}\` is not snake_case.`,
                            );
                        }
                    }
                }

                return errors;
            }),
    },
    {
        id: 'F11',
        title: 'error codes registered in the fleet registry',
        appliesTo: ['package', 'app'],
        run: (repo) => findErrorCodeViolations(repo, readErrorCodeRegistry()),
    },
    {
        id: 'F14',
        title: 'test fakes live in the `Testing` namespace',
        appliesTo: ['package'],
        run: (repo) => {
            const misplaced = repo.sourceFiles
                .filter(
                    (file) =>
                        !file.path.includes('/Testing/') &&
                        /^(?:Fake|InMemory)[A-Z]\w*\.php$/.test(
                            path.basename(file.path),
                        ),
                )
                .map(
                    (file) =>
                        `${file.path}: a test fake belongs in src/Testing/.`,
                );
            const hasContracts = repo.sourceFiles.some((file) =>
                file.path.startsWith('src/Contracts/'),
            );
            const hasTesting = repo.sourceFiles.some((file) =>
                file.path.startsWith('src/Testing/'),
            );

            return [
                ...misplaced,
                ...(hasContracts && !hasTesting
                    ? [
                          'src/Contracts/ has interfaces but src/Testing/ has no fakes for products to test with.',
                      ]
                    : []),
            ];
        },
    },
    {
        id: 'F12',
        title: 'the same files in every package',
        appliesTo: ['package'],
        run: (repo) => findPackageFileViolations(repo.root, repo.testFiles),
    },
    {
        id: 'F13',
        title: 'a 1.0 never depends on a 0.x or pre-release qiick package',
        appliesTo: ['package', 'app'],
        run: (repo) => findReleaseOrderViolations(repo.root),
    },
    {
        id: 'F15',
        title: 'actions and reusable workflows pinned by commit SHA',
        appliesTo: ['package', 'app'],
        run: (repo) => findUnpinnedWorkflowReferences(repo.root),
    },
    {
        id: 'F18',
        title: 'the same product structure',
        appliesTo: ['app'],
        run: (repo) => findProductStructureViolations(repo),
    },
    {
        id: 'F35',
        title: 'upgrade clear-first configuration cache',
        appliesTo: ['app'],
        run: (repo) =>
            findUpgradeConfigFingerprintViolations(repo, findCommands(repo)),
    },
    {
        id: 'F19',
        title: 'a security policy',
        appliesTo: ['package', 'app'],
        run: (repo) => findSecurityPolicyViolations(repo.root),
    },
    {
        id: 'F20',
        title: 'a secrets runbook that lists every secret',
        appliesTo: ['app'],
        run: (repo) => findSecretsRunbookViolations(repo.root),
    },
    {
        id: 'F22',
        title: 'a backup runbook and a recent restore drill',
        appliesTo: ['app'],
        run: (repo) => findBackupRunbookViolations(repo.root, repo.today),
    },
    {
        id: 'F23',
        title: 'release tags verified as signed',
        appliesTo: ['package', 'app'],
        run: (repo) =>
            SIGNED_TAG_WORKFLOW.test(readWorkflowsText(repo.root))
                ? []
                : [
                      'no workflow calls qiick-io/app-ui/.github/workflows/signed-tag.yml on a tag push (job id `signed-tag`).',
                  ],
    },
    {
        id: 'F24',
        title: 'audited, updated and attested dependencies',
        appliesTo: ['package', 'app'],
        run: (repo) => findSupplyChainViolations(repo),
    },
    {
        id: 'F25',
        title: 'strict Laravel',
        appliesTo: ['package', 'app'],
        run: (repo) => findStrictLaravelViolations(repo),
    },
    {
        id: 'F26',
        title: 'observability with Excubia',
        appliesTo: ['app'],
        run: (repo) => findObservabilityViolations(repo),
    },
    {
        id: 'F27',
        title: 'a versioned public API described in OpenAPI',
        appliesTo: ['app'],
        run: (repo) => findPublicApiViolations(repo),
    },
    {
        id: 'F28',
        title: 'the shared UI checks and browser tests',
        appliesTo: ['app'],
        run: (repo) => findUiQualityViolations(repo),
    },
    {
        id: 'F29',
        title: 'a privacy page',
        appliesTo: ['app'],
        run: (repo) =>
            findMissingSections(
                repo.root,
                'docs/privacy.md',
                [
                    'Personal data',
                    'Processors and outbound destinations',
                    'Export and erasure',
                    'Telemetry',
                ],
                'privacy.md',
            ),
    },
    {
        id: 'F30',
        title: 'deploy and incident runbooks',
        appliesTo: ['app'],
        run: (repo) => [
            ...findMissingSections(
                repo.root,
                'docs/runbooks/deploy.md',
                ['Rollback'],
                'runbook-deploy.md',
            ),
            ...findMissingSections(
                repo.root,
                'docs/runbooks/incident.md',
                ['First steps', 'After the incident'],
                'runbook-incident.md',
            ),
        ],
    },
    {
        id: 'F34',
        title: 'ASVS 5.0 L2',
        appliesTo: ['app'],
        run: (repo) => findAsvsRegisterViolations(repo.root),
    },
    {
        id: 'F36',
        title: 'release provenance and SBOM attestation',
        appliesTo: ['package', 'app'],
        run: (repo) => findReleaseProvenanceViolations(repo.root),
    },
    {
        id: 'F37',
        title: 'GDPR records, privacy by default and export (before the first stable release)',
        appliesTo: ['package', 'app'],
        run: (repo) => findGdprViolations(repo),
    },
    {
        id: 'F38',
        title: 'Cyber Resilience Act support period and updates (before the first stable release)',
        appliesTo: ['package', 'app'],
        run: (repo) => findCyberResilienceViolations(repo),
    },
    {
        id: 'F39',
        title: 'OpenAPI 3.1',
        appliesTo: ['app'],
        run: (repo) => findOpenApiVersionViolations(repo.root),
    },
    {
        id: 'F40',
        title: 'accessibility and AI transparency statements (before the first stable release)',
        appliesTo: ['app'],
        run: (repo) => findStatementViolations(repo),
    },
    {
        id: 'F41',
        title: 'a CVE for every security advisory',
        appliesTo: ['package', 'app'],
        run: (repo) => {
            const policy = readSecurityPolicy(repo.root);

            // A missing policy is F19's finding, not a second one here.
            return policy === null || /\bCVE\b/.test(policy)
                ? []
                : [
                      'SECURITY.md does not say that every published advisory carries a CVE ID.',
                  ];
        },
    },
    {
        id: 'F42',
        title: 'OWASP API Top 10 and CWE Top 25 traceability',
        appliesTo: ['app'],
        run: (repo) => findTraceabilityViolations(repo.root),
    },
    {
        id: 'F43',
        title: 'governance files',
        appliesTo: ['package', 'app'],
        run: (repo) => findGovernanceViolations(repo.root),
    },
    {
        id: 'F57',
        title: 'CRA classification and Art. 14 reporting in GOVERNANCE.md',
        appliesTo: ['package', 'app'],
        run: (repo) => findCraClassificationViolations(repo.root),
    },
    {
        id: 'F44',
        title: 'REUSE / SPDX licensing',
        appliesTo: ['package', 'app'],
        run: (repo) => [
            ...(readText(repo.root, 'REUSE.toml') === null
                ? ['REUSE.toml is missing (standards/templates/REUSE.toml).']
                : []),
            ...(/uses:\s*qiick-io\/app-ui\/\.github\/workflows\/reuse\.yml@/.test(
                readWorkflowsText(repo.root),
            )
                ? []
                : ['no workflow calls the shared reuse.yml (`reuse lint`).']),
        ],
    },
    {
        id: 'F45',
        title: 'a Diátaxis docs index',
        appliesTo: ['package', 'app'],
        run: (repo) =>
            fs.existsSync(path.join(repo.root, 'docs'))
                ? findMissingSections(
                      repo.root,
                      'docs/README.md',
                      [
                          'Tutorials',
                          'How-to guides',
                          'Reference',
                          'Explanation',
                      ],
                      'docs-index.md',
                  )
                : [],
    },
    {
        id: 'F48',
        title: 'shared date and time controls',
        appliesTo: ['app'],
        run: (repo) => findProductUiViolations(repo.root, 'date'),
    },
    {
        id: 'F49',
        title: 'shared data tables',
        appliesTo: ['app'],
        run: (repo) => findProductUiViolations(repo.root, 'table'),
    },
    {
        id: 'F50',
        title: 'shared select and combobox controls',
        appliesTo: ['app'],
        run: (repo) => findProductUiViolations(repo.root, 'select'),
    },
    {
        id: 'F51',
        title: 'sections revealed with the shared collapsible section',
        appliesTo: ['app'],
        run: (repo) => findProductUiViolations(repo.root, 'disclosure'),
    },
    {
        id: 'F52',
        title: 'new-password fields use the shared password input',
        appliesTo: ['app'],
        run: (repo) => findProductUiViolations(repo.root, 'new-password'),
    },
    {
        id: 'F63',
        title: 'bulk actions in the shared selection bar',
        appliesTo: ['app'],
        run: (repo) => [
            ...findProductUiViolations(repo.root, 'selection-bar'),
            ...findSelectionBarOverrideViolations(
                readText(repo.root, 'app-ui.overrides.json'),
            ),
        ],
    },
    {
        id: 'F55',
        title: 'AI-readable docs (llms.txt and crawler policy)',
        appliesTo: ['package', 'app'],
        run: (repo) =>
            findAiReadableDocsViolations(repo.root, {
                isPublicSite: repo.isPublicSite === true,
            }),
    },
];

const UI_TAG =
    /<(?<name>[a-z][\w.:-]*)(?=[\s/>])(?<attributes>(?:"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\}|[^"'{}<>])*)>/gi;
const UI_ATTRIBUTE =
    /\s+([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*(?:"([^"]*)"|'([^']*)'|`([^`$]*)`)\s*(?:as const\s*)?\}|\{(?:[^{}]|\{[^{}]*\})*\}|([^\s"'`=<>{}]+))/g;
const TABLE_PRIMITIVE_IMPORT =
    /(?:\bfrom\s*|\b(?:import|require)\(\s*)(["'])(?:[^"'\n]*\/)?ui\/table(?:\.[cm]?[jt]sx?)?\1/g;

// Registry drift verifies these implementations. Their internal markup is part
// of the shared table or the shared screen-reader equivalent of a chart.
const SHARED_TABLE_IMPLEMENTATION_FILES =
    /^resources\/js\/components\/(?:admin\/data-table(?:-content)?|ui\/table|charts\/chart-data-table)\.[jt]sx?$/;

/** Read the literal HTML and JSX attributes without matching text inside another attribute. */
function literalUiAttributes(attributes) {
    return new Map(
        Array.from(attributes.matchAll(UI_ATTRIBUTE), ([, name, ...values]) => [
            name.toLowerCase(),
            (values.find((value) => value !== undefined) ?? '')
                .trim()
                .replace(/^(['"])(.*)\1$/s, '$2')
                .toLowerCase(),
        ]),
    );
}

/** F48–F52 and F63 check literal markup in shipping JavaScript and Blade; line numbers refer to source. */
function findProductUiViolations(root, rule) {
    const files = [
        ...listFiles(
            path.join(root, 'resources/js'),
            /\.(?:[cm]?jsx?|tsx?|vue|svelte)$/i,
        ),
        ...listFiles(path.join(root, 'resources'), /\.blade\.php$/i),
    ];

    return files.flatMap((absolutePath) => {
        const relativePath = path
            .relative(root, absolutePath)
            .split(path.sep)
            .join('/');

        if (
            /(?:^|\/)(?:__tests__|__fixtures__|node_modules)\/|\.(?:test|spec|stories)\./.test(
                relativePath,
            ) ||
            (rule === 'table' &&
                SHARED_TABLE_IMPLEMENTATION_FILES.test(relativePath))
        ) {
            return [];
        }

        const sourceText = fs.readFileSync(absolutePath, 'utf8');

        if (rule === 'date') {
            return findDateInputViolations(relativePath, sourceText);
        }

        if (rule === 'select') {
            return findNativeSelectViolations(relativePath, sourceText);
        }

        if (rule === 'disclosure') {
            return findDisclosureToggleViolations(relativePath, sourceText);
        }

        if (rule === 'new-password') {
            return findNewPasswordInputViolations(relativePath, sourceText);
        }

        if (rule === 'selection-bar') {
            return findSelectionBarViolations(relativePath, sourceText);
        }

        const source = sourceText.replace(
            /(["'`])(?:\\[^]|(?!\1)[^\\])*\1|\/\*[^]*?\*\/|<!--[^]*?-->|\{\{--[^]*?--\}\}|^[\t ]*\/\/[^\n]*/gm,
            (match, quote) => (quote ? match : match.replace(/[^\n]/g, ' ')),
        );
        const location = (index) =>
            `${relativePath}:${source.slice(0, index).split('\n').length}`;

        const primitiveImport = [
            ...source.matchAll(TABLE_PRIMITIVE_IMPORT),
        ].map(
            (match) =>
                `${location(match.index)} imports the table primitive. Use @qiick/data-table.`,
        );
        const tableMarkup = [...source.matchAll(UI_TAG)].filter(
            ({ groups }) =>
                /(?:^|[.:-])table$/.test(
                    relativePath.endsWith('.blade.php')
                        ? groups.name.toLowerCase()
                        : groups.name,
                ) ||
                literalUiAttributes(groups.attributes).get('role') === 'table',
        );

        return [
            ...primitiveImport,
            ...tableMarkup.map(
                (match) =>
                    `${location(match.index)} renders a custom table. Use @qiick/data-table.`,
            ),
        ];
    });
}

/**
 * @param {string} root
 * @param {string} relativePath
 * @returns {string | null} The file's text, or null when it does not exist
 */
function readText(root, relativePath) {
    const absolutePath = path.join(root, relativePath);
    const directory = path.dirname(absolutePath);

    // Compared by exact name: macOS would open PUBLIC-API.md for public-api.md, Linux CI would not.
    return fs.existsSync(directory) &&
        fs.readdirSync(directory).includes(path.basename(absolutePath))
        ? fs.readFileSync(absolutePath, 'utf8')
        : null;
}

/**
 * Parse robots.txt into groups of { userAgents, disallowRoot }.
 * A group has disallowRoot when it contains a `Disallow: /` line (exact root).
 * @param {string} robotsText
 * @returns {Array<{ userAgents: string[], hasDisallowRoot: boolean }>}
 */
export function parseRobotsGroups(robotsText) {
    /** @type {Array<{ userAgents: string[], hasDisallowRoot: boolean }>} */
    const groups = [];
    /** @type {string[]} */
    let pendingUserAgents = [];
    /** @type {{ userAgents: string[], hasDisallowRoot: boolean } | null} */
    let currentGroup = null;

    const finishGroup = () => {
        if (currentGroup !== null) {
            groups.push(currentGroup);
            currentGroup = null;
        }
    };

    for (const rawLine of robotsText.split(/\r?\n/)) {
        const line = rawLine.replace(/#.*$/, '').trim();

        if (line.length === 0) {
            continue;
        }

        const userAgentMatch = /^user-agent:\s*(.+)$/i.exec(line);

        if (userAgentMatch) {
            const token = userAgentMatch[1].trim();

            if (currentGroup !== null) {
                finishGroup();
                pendingUserAgents = [];
            }

            pendingUserAgents.push(token);
            continue;
        }

        if (pendingUserAgents.length > 0 && currentGroup === null) {
            currentGroup = {
                userAgents: [...pendingUserAgents],
                hasDisallowRoot: false,
            };
            pendingUserAgents = [];
        }

        if (currentGroup === null) {
            continue;
        }

        const disallowMatch = /^disallow:\s*(.*)$/i.exec(line);

        if (disallowMatch && disallowMatch[1].trim() === '/') {
            currentGroup.hasDisallowRoot = true;
        }
    }

    finishGroup();

    return groups;
}

/**
 * F55: llms.txt present. When `conventions.site` is true, also require the
 * crawler robots policy and llms-full.txt (products with a default Laravel
 * public/robots.txt must not set site).
 * @param {string} root
 * @param {{ isPublicSite?: boolean }} [options]
 * @returns {string[]}
 */
export function findAiReadableDocsViolations(
    root,
    { isPublicSite = false } = {},
) {
    /** @type {string[]} */
    const errors = [];

    if (readText(root, 'llms.txt') === null) {
        errors.push(
            'llms.txt is missing at the repository root (docs/ai-readable-docs.md / llmstxt.org).',
        );
    }

    if (!isPublicSite) {
        return errors;
    }

    const robotsRelativePath = ['robots.txt', 'public/robots.txt'].find(
        (relativePath) => readText(root, relativePath) !== null,
    );

    if (robotsRelativePath === undefined) {
        errors.push(
            'robots.txt is missing (conventions.site requires a public-site crawler policy; docs/ai-readable-docs.md).',
        );

        return errors;
    }

    const robotsText = readText(root, robotsRelativePath) ?? '';
    const groups = parseRobotsGroups(robotsText);
    const groupsFor = (token) =>
        groups.filter((group) =>
            group.userAgents.some(
                (userAgent) => userAgent.toLowerCase() === token.toLowerCase(),
            ),
        );

    if (groupsFor('*').some((group) => group.hasDisallowRoot)) {
        errors.push(
            `${robotsRelativePath}: User-agent: * must not Disallow: / (it would block retrieval crawlers that fall through to *; docs/ai-readable-docs.md).`,
        );
    }

    for (const token of AI_TRAINING_USER_AGENTS) {
        const namedGroups = groupsFor(token);

        if (
            namedGroups.length === 0 ||
            !namedGroups.some((group) => group.hasDisallowRoot)
        ) {
            errors.push(
                `${robotsRelativePath}: training token ${token} must have its own group with Disallow: / (docs/ai-readable-docs.md).`,
            );
        }
    }

    for (const token of AI_RETRIEVAL_USER_AGENTS) {
        if (groupsFor(token).some((group) => group.hasDisallowRoot)) {
            errors.push(
                `${robotsRelativePath}: retrieval token ${token} must not Disallow: / (docs/ai-readable-docs.md).`,
            );
        }
    }

    if (
        readText(root, 'llms-full.txt') === null &&
        readText(root, 'public/llms-full.txt') === null
    ) {
        errors.push(
            'llms-full.txt is missing (required when conventions.site is true; docs/ai-readable-docs.md).',
        );
    }

    return errors;
}

/** Checks the L2 register's shape and coverage; evidence and applicability are reviewed by people. */
function findAsvsRegisterViolations(root) {
    const relativePath = 'docs/asvs.md';
    const register = readText(root, relativePath);

    if (register === null) {
        return [
            `${relativePath} is missing; start from standards/templates/asvs.md.`,
        ];
    }

    const header = ['Requirement', 'Status', 'Evidence', 'Owner package'];
    const statuses = ['Met', 'Partial', 'Not applicable', 'Gap'];
    const idPattern = /^v5\.0\.0-\d+\.\d+\.\d+$/;
    const template = fs.readFileSync(
        path.join(standardsRoot, 'templates/asvs.md'),
        'utf8',
    );
    const expectedIds = new Set(
        Array.from(
            template.matchAll(/^\| (v5\.0\.0-\d+\.\d+\.\d+) /gm),
            ([, id]) => id,
        ),
    );
    const seenIds = new Set();
    const errors = [];
    let isRegisterTable = false;

    for (const [index, line] of register.split(/\r?\n/).entries()) {
        const cells = line.trim().startsWith('|')
            ? markdownTableCells(line)
            : null;

        if (cells === null) {
            isRegisterTable = false;
            continue;
        }

        if (cells.join('|') === header.join('|')) {
            isRegisterTable = true;
            continue;
        }

        const [id, status, evidence] = cells;

        if (
            (!isRegisterTable && !idPattern.test(id)) ||
            cells.every((cell) => /^:?-{3,}:?$/.test(cell))
        ) {
            continue;
        }

        const location = `${relativePath}:${index + 1}`;

        if (
            !isRegisterTable ||
            cells.length !== header.length ||
            !expectedIds.has(id)
        ) {
            errors.push(
                `${location} needs a valid ASVS 5.0 L1 or L2 ID and the four register columns.`,
            );
            continue;
        }

        if (seenIds.has(id)) {
            errors.push(`${location}: ${id} is listed more than once.`);
        }

        seenIds.add(id);

        if (
            !statuses.includes(status) ||
            !evidence ||
            /^(?:[-–—]+|todo|tbd|n\/a)$/i.test(evidence)
        ) {
            errors.push(
                `${location}: ${id} needs a valid status and evidence.`,
            );
        }

        // Drift runs offline. Review verifies that the linked issue carries the ASVS prefix.
        if (
            status === 'Gap' &&
            !/(?:https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/[1-9]\d*\b|(?<![\w/#])#[1-9]\d*\b)/.test(
                evidence,
            )
        ) {
            errors.push(`${location}: ${id} must link its [asvs] issue.`);
        }
    }

    const missingIds = [...expectedIds].filter((id) => !seenIds.has(id));

    if (missingIds.length > 0) {
        const sample = missingIds.slice(0, 8).join(', ');
        errors.push(
            `${relativePath} is missing ${missingIds.length} requirements: ${sample}${missingIds.length > 8 ? ', …' : ''}.`,
        );
    }

    return errors;
}

/**
 * Released versions in a Keep a Changelog file, newest first (`[Unreleased]` excluded).
 * @param {string} changelogText
 */
export function releasedVersions(changelogText) {
    return [...changelogText.matchAll(/^## \[(\d+\.\d+\.\d+[^\]]*)\]/gm)].map(
        (match) => match[1],
    );
}

/**
 * Whether the CHANGELOG has a stable release, the fleet's definition: any
 * version without a pre-release suffix (`0.8.0` counts, `1.0.0-beta.1` does
 * not). The gate of the drill (F22).
 * @param {string} root
 */
function hasStableRelease(root) {
    return releasedVersions(readText(root, 'CHANGELOG.md') ?? '').some(
        (version) => /^\d+\.\d+\.\d+$/.test(version),
    );
}

/**
 * Whether the rules required before the first stable release (F37, F38,
 * F40) apply: once there is one, and always in the `--all` report, so a
 * repo sees them before its first stable release.
 * @param {RepoSnapshot} repo
 */
function isLegalGateOpen(repo) {
    return repo.isAlignmentReport === true || hasStableRelease(repo.root);
}

/**
 * The cells of a GitHub Markdown table row: the outer pipes are optional
 * and an escaped `\\|` stays inside its cell. Null for a line that is not a row.
 * @param {string} line
 * @returns {string[] | null}
 */
function markdownTableCells(line) {
    const row = line.trim();

    if (!row.includes('|')) {
        return null;
    }

    return row
        .replace(/^\|/, '')
        .replace(/(?<!\\)\|$/, '')
        .split(/(?<!\\)\|/)
        .map((cell) => cell.trim());
}

/**
 * F12: public API page with its test, deprecation policy, security checklist
 * mapped to tests, dated decisions, UPGRADING per version, CHANGELOG with
 * compare links. The dependency register (`docs/dependencies.md`) has its own
 * check in the standards drift (`"package": true`).
 * @param {string} root
 * @param {{ path: string, text: string }[]} testFiles
 */
export function findPackageFileViolations(root, testFiles) {
    /** @type {string[]} */
    const errors = [];
    const publicApi = readText(root, 'docs/public-api.md');

    if (publicApi === null) {
        errors.push('docs/public-api.md is missing.');
    } else if (!/^#+ Deprecation policy$/m.test(publicApi)) {
        errors.push('docs/public-api.md has no "Deprecation policy" section.');
    }

    if (!testFiles.some((file) => file.text.includes('public-api.md'))) {
        errors.push(
            'no test reads docs/public-api.md (tests/Arch/PublicApiTest.php: every @api class is listed).',
        );
    }

    const securityChecklist = readText(root, 'docs/security-checklist.md');

    if (securityChecklist === null) {
        errors.push('docs/security-checklist.md is missing.');
    } else if (!/^\|.*Covering test.*\|$/m.test(securityChecklist)) {
        errors.push(
            'docs/security-checklist.md has no table with a "Covering test" column.',
        );
    }

    const decisionsDirectory = path.join(root, 'docs/decisions');
    const decisionFiles = fs.existsSync(decisionsDirectory)
        ? fs
              .readdirSync(decisionsDirectory)
              .filter((name) => name.endsWith('.md'))
        : [];

    if (decisionFiles.length === 0) {
        errors.push('docs/decisions/ has no decision.');
    }

    for (const name of decisionFiles) {
        const date = name.match(
            /^(\d{4}-\d{2}-\d{2})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/,
        )?.[1];
        const heading =
            readText(root, `docs/decisions/${name}`)?.match(/^# (.+)$/m)?.[1] ??
            '';

        if (!date) {
            errors.push(
                `docs/decisions/${name} is not named YYYY-MM-DD-<kebab-slug>.md.`,
            );
        } else if (!heading.startsWith(`${date}: `)) {
            errors.push(
                `docs/decisions/${name}: the title is not "# ${date}: <title>".`,
            );
        }
    }

    const changelog = readText(root, 'CHANGELOG.md');
    const upgrading = readText(root, 'UPGRADING.md');

    if (changelog === null) {
        errors.push('CHANGELOG.md is missing.');
    } else {
        if (!/^## \[Unreleased\]/m.test(changelog)) {
            errors.push('CHANGELOG.md has no [Unreleased] section.');
        }

        for (const version of releasedVersions(changelog)) {
            if (!changelog.includes(`[${version}]: http`)) {
                errors.push(`CHANGELOG.md: [${version}] has no compare link.`);
            }

            if (upgrading !== null && !upgrading.includes(version)) {
                errors.push(`UPGRADING.md has no section for ${version}.`);
            }
        }
    }

    if (upgrading === null) {
        errors.push('UPGRADING.md is missing.');
    }

    return errors;
}

/**
 * F13: once a repo's own version line is 1.x (a pre-release included), its
 * qiick dependencies are 1.x too; once it is stable, they are stable.
 * @param {string} root
 */
export function findReleaseOrderViolations(root) {
    const composerText = readText(root, 'composer.json');
    const ownVersion = releasedVersions(
        readText(root, 'CHANGELOG.md') ?? '',
    )[0];

    if (composerText === null || ownVersion === undefined) {
        return [];
    }

    const isOneZeroLine = Number(ownVersion.split('.')[0]) >= 1;
    const isStable = !ownVersion.includes('-');
    const qiickRequirements = Object.entries(
        JSON.parse(composerText).require ?? {},
    ).filter(([name]) => name.startsWith('qiick/'));

    return qiickRequirements.flatMap(([name, constraint]) => [
        ...(isOneZeroLine && /(?:^|[|\s,])[\^~]?0\.|^0\./.test(constraint)
            ? [
                  `composer.json: ${ownVersion} requires ${name} ${constraint}, a 0.x line; ${name} releases 1.0 first.`,
              ]
            : []),
        ...(isStable && /@(?:alpha|beta|RC|dev)|dev-/i.test(constraint)
            ? [
                  `composer.json: stable ${ownVersion} requires ${name} ${constraint}, a pre-release.`,
              ]
            : []),
    ]);
}

/**
 * F15: every `uses:` in the repo's workflows is a local path, a Docker image
 * or pinned by a full commit SHA.
 * @param {string} root
 */
export function findUnpinnedWorkflowReferences(root) {
    return listFiles(path.join(root, '.github/workflows'), /\.ya?ml$/).flatMap(
        (absolutePath) =>
            [
                ...fs
                    .readFileSync(absolutePath, 'utf8')
                    .matchAll(/^\s*(?:-\s*)?uses:\s*['"]?([^\s'"#]+)/gm),
            ]
                .map((match) => match[1])
                .filter(
                    (reference) =>
                        !reference.startsWith('./') &&
                        !reference.startsWith('docker://') &&
                        !/@[0-9a-f]{40}$/.test(reference),
                )
                .map(
                    (reference) =>
                        `${path.relative(root, absolutePath)}: \`${reference}\` is not pinned by commit SHA.`,
                ),
    );
}

/**
 * F18: beta checklist, installer and upgrade commands, local database rules.
 * @param {RepoSnapshot} repo
 */
export function findProductStructureViolations(repo) {
    /** @type {string[]} */
    const errors = [];
    const commandNames = findCommands(repo).map((command) => command.name);

    if (readText(repo.root, 'docs/beta-readiness.md') === null) {
        errors.push(
            'docs/beta-readiness.md is missing (the fleet beta checklist, standards/templates/beta-readiness.md).',
        );
    }

    for (const verb of ['install', 'upgrade']) {
        if (!commandNames.includes(`${repo.shortName}:${verb}`)) {
            errors.push(`no \`${repo.shortName}:${verb}\` command.`);
        }
    }

    const environmentExample = readText(repo.root, '.env.example');
    const databaseName = repo.repoName.replace(/-/g, '_');

    if (environmentExample === null) {
        errors.push('.env.example is missing.');
    } else if (
        !/^DB_CONNECTION=sqlite$/m.test(environmentExample) &&
        !new RegExp(`^DB_DATABASE=${databaseName}$`, 'm').test(
            environmentExample,
        )
    ) {
        errors.push(
            `.env.example: the local database is SQLite or \`${databaseName}\`, the app's one database.`,
        );
    }

    if (
        !/name="DB_DATABASE" value="(?::memory:|[a-z_]+_testing)"/.test(
            readText(repo.root, 'phpunit.xml') ?? '',
        )
    ) {
        errors.push(
            'phpunit.xml does not pin DB_DATABASE to :memory: (or a *_testing database): tests could run against the development database.',
        );
    }

    return errors;
}

/**
 * Extract the body of `handle()` with brace counting (not a greedy regex).
 * @param {string} source
 */
export function extractHandleMethodBody(source) {
    const match = source.match(
        /function\s+handle\s*\([^)]*\)\s*(?::\s*[\w|\\]+)?\s*\{/,
    );

    if (match === null || match.index === undefined) {
        return '';
    }

    let depth = 0;
    const start = match.index + match[0].length;

    for (let index = start; index < source.length; index += 1) {
        const character = source[index];

        if (character === '{') {
            depth += 1;
        } else if (character === '}') {
            if (depth === 0) {
                return source.slice(start, index);
            }

            depth -= 1;
        }
    }

    return source.slice(start);
}

/**
 * F35 handle() wiring rules (mirrored by UpgradeCacheWorkflow::validateHandleWiring).
 * Upgrade clears cache then runs steps then queue:restart — never rebuilds config:cache.
 * @param {string} handleBody
 * @returns {string[]}
 */
export function validateUpgradeHandleWiring(handleBody) {
    /** @type {string[]} */
    const errors = [];
    const beginMatch = handleBody.match(
        /\$this->beginUpgradeWithFreshConfiguration\s*\(/,
    );
    const migrateMatch = handleBody.match(
        /\$this->call\(\s*['"]migrate['"]|Artisan::call\(\s*['"]migrate['"]/,
    );
    const queueRestartMatch = handleBody.match(/['"]queue:restart['"]/);
    const beginPosition = beginMatch?.index;
    const migratePosition = migrateMatch?.index;
    const queueRestartPosition = queueRestartMatch?.index;

    if (beginPosition === undefined) {
        errors.push(
            'handle() must call beginUpgradeWithFreshConfiguration() before migrate / package checks.',
        );
    }

    if (queueRestartPosition === undefined) {
        errors.push(
            'handle() must call queue:restart after upgrade steps (caching is left to the deploy pipeline).',
        );
    }

    if (
        beginPosition !== undefined &&
        migratePosition !== undefined &&
        migratePosition < beginPosition
    ) {
        errors.push(
            'handle() must not call migrate before beginUpgradeWithFreshConfiguration().',
        );
    }

    if (
        beginPosition !== undefined &&
        queueRestartPosition !== undefined &&
        queueRestartPosition < beginPosition
    ) {
        errors.push(
            'handle() must call queue:restart after beginUpgradeWithFreshConfiguration().',
        );
    }

    if (
        beginPosition !== undefined &&
        !/if\s*\(\s*\(\s*\$\w+\s*=\s*\$this->beginUpgradeWithFreshConfiguration\s*\(\s*\)\s*\)\s*!==\s*null\s*\)\s*(?:\{[^}]*return\s+\$\w+|return\s+\$\w+)/s.test(
            handleBody,
        )
    ) {
        errors.push(
            'handle() must return the beginUpgradeWithFreshConfiguration() exit code when it is non-null.',
        );
    }

    if (/finishUpgradeConfigurationCache\s*\(/.test(handleBody)) {
        errors.push(
            'handle() must not call finishUpgradeConfigurationCache(); upgrade never rebuilds the config cache.',
        );
    }

    if (/['"]config:cache['"]/.test(handleBody)) {
        errors.push(
            'handle() must not call config:cache; leave caching to the deploy pipeline.',
        );
    }

    if (
        /['"]route:cache['"]|['"]event:cache['"]|['"]view:cache['"]/.test(
            handleBody,
        )
    ) {
        errors.push(
            'handle() must not rebuild route/event/view caches; leave caching to the deploy pipeline.',
        );
    }

    if (/\$this->call\(\s*['"]optimize['"]/.test(handleBody)) {
        errors.push(
            'handle() must not call in-process optimize; leave caching to the deploy pipeline (optimize:clear is fine).',
        );
    }

    return errors;
}

/**
 * F35 (upgrade robustness): clear-first config cache workflow so `<app>:upgrade`
 * never trusts a cache it did not build. Shared helper: `standards/php/upgrade/`.
 * Separately divergible from F18. Behaviour is proved by
 * `standards/php/upgrade/tests/behaviour.php` (and product Pest tests).
 * @param {RepoSnapshot} repo
 * @param {{ name: string, signature: string, file: string, text: string }[]} commands
 */
export function findUpgradeConfigFingerprintViolations(repo, commands) {
    /** @type {string[]} */
    const errors = [];
    const requiredFiles = [
        {
            pattern: /ConfigurationCache\.php$/,
            label: 'ConfigurationCache',
        },
        {
            pattern: /UpgradeCacheWorkflow\.php$/,
            label: 'UpgradeCacheWorkflow',
        },
        {
            pattern: /EnsuresFreshConfigurationForUpgradeTrait\.php$/,
            label: 'EnsuresFreshConfigurationForUpgradeTrait',
        },
    ];

    for (const requiredFile of requiredFiles) {
        if (
            !repo.sourceFiles.some((file) =>
                requiredFile.pattern.test(file.path),
            )
        ) {
            errors.push(
                `no \`${requiredFile.label}\` under \`app/\` (copy standards/php/upgrade/).`,
            );
        }
    }

    if (
        repo.sourceFiles.some((file) =>
            /ChildOutputSanitizer\.php$/.test(file.path),
        )
    ) {
        errors.push(
            'ChildOutputSanitizer must not be used: never relay child upgrade output; print only the step name and exit status (no child log files).',
        );
    }

    const trait = repo.sourceFiles.find((file) =>
        /EnsuresFreshConfigurationForUpgradeTrait\.php$/.test(file.path),
    );

    if (trait !== undefined) {
        if (/ChildOutputSanitizer/.test(trait.text)) {
            errors.push(
                `\`${trait.path}\`: must not relay or sanitize child output; print step name and exit status only.`,
            );
        }

        if (/file_put_contents|Child log:|qiick-upgrade-/.test(trait.text)) {
            errors.push(
                `\`${trait.path}\`: must not write child output to log files.`,
            );
        }

        if (
            !/assertReadyToMigrateWithoutConfigurationCache|configurationIsCached/.test(
                trait.text,
            )
        ) {
            errors.push(
                `\`${trait.path}\`: must re-check that the worker did not boot from a config cache before migrate.`,
            );
        }

        if (
            !/targetEnvironment|processAppEnvironment|environmentDisagrees/.test(
                trait.text,
            )
        ) {
            errors.push(
                `\`${trait.path}\`: must resolve the target from CLI --env / process APP_ENV only (never cached config) and refuse disagreement.`,
            );
        }

        if (
            /config:cache|recacheConfiguration|finishUpgradeConfigurationCache|route:cache|event:cache|view:cache/.test(
                trait.text,
            )
        ) {
            errors.push(
                `\`${trait.path}\`: must not rebuild config/route/event/view caches; leave caching to the deploy pipeline.`,
            );
        }

        if (
            /laravel->environment\(\)/.test(trait.text) &&
            !/environmentDisagrees|disagreement|cached/.test(trait.text)
        ) {
            errors.push(
                `\`${trait.path}\`: must not use laravel->environment() as the child --env source.`,
            );
        }
    }

    const upgradeCommand = commands.find(
        (command) => command.name === `${repo.shortName}:upgrade`,
    );

    if (upgradeCommand === undefined) {
        return errors;
    }

    const upgradeText = upgradeCommand.text;
    const handleBody = extractHandleMethodBody(upgradeText);
    const composesTrait =
        /(?:^|\n)\s*use\s+EnsuresFreshConfigurationForUpgradeTrait\s*;/.test(
            upgradeText,
        );
    const importsTraitOnly =
        /\buse\s+App\\Traits\\EnsuresFreshConfigurationForUpgradeTrait\s*;/.test(
            upgradeText,
        ) && !composesTrait;

    if (importsTraitOnly) {
        errors.push(
            `\`${upgradeCommand.file}\`: imports EnsuresFreshConfigurationForUpgradeTrait but does not compose it inside the class.`,
        );
    }

    if (!composesTrait) {
        errors.push(
            `\`${upgradeCommand.file}\`: \`${repo.shortName}:upgrade\` must compose EnsuresFreshConfigurationForUpgradeTrait (clear-first cache workflow from standards/php/upgrade/).`,
        );

        return errors;
    }

    for (const wiringError of validateUpgradeHandleWiring(handleBody)) {
        errors.push(`\`${upgradeCommand.file}\`: ${wiringError}`);
    }

    return errors;
}

/**
 * @typedef {{ code: string, owner: string, description: string, replacedBy?: string }} ErrorCodeEntry
 */

/**
 * The fleet registry of machine error codes (`standards/error-codes.json`).
 * @returns {{ sharedOwners: string[], codes: ErrorCodeEntry[] }}
 */
export function readErrorCodeRegistry() {
    return JSON.parse(
        fs.readFileSync(path.join(standardsRoot, 'error-codes.json'), 'utf8'),
    );
}

/**
 * Registry errors: duplicate or non-snake_case codes, missing fields.
 * @param {{ sharedOwners: string[], codes: ErrorCodeEntry[] }} registry
 */
export function findErrorCodeRegistryErrors(registry) {
    /** @type {string[]} */
    const errors = [];
    const seenCodes = new Set();

    for (const entry of registry.codes) {
        if (seenCodes.has(entry.code)) {
            errors.push(`error code \`${entry.code}\` is registered twice.`);
        }

        seenCodes.add(entry.code);

        if (!SNAKE_CASE.test(entry.code)) {
            errors.push(`error code \`${entry.code}\` is not snake_case.`);
        }

        if (
            typeof entry.owner !== 'string' ||
            entry.owner === '' ||
            typeof entry.description !== 'string' ||
            entry.description === ''
        ) {
            errors.push(
                `error code \`${entry.code}\` needs an owner and a description.`,
            );
        }
    }

    for (const entry of registry.codes) {
        const replacement = registry.codes.find(
            (candidate) => candidate.code === entry.replacedBy,
        );

        if (entry.replacedBy !== undefined && !replacement) {
            errors.push(
                `error code \`${entry.code}\` is replaced by \`${entry.replacedBy}\`, which is not registered.`,
            );
        }
    }

    return errors;
}

/**
 * A repo's `docs/error-codes.md` against the registry: every code it lists is
 * registered, and owned by the repo or a shared owner; every code the registry
 * gives the repo is listed. A repo without the file defines no code.
 * @param {RepoSnapshot} repo
 * @param {{ sharedOwners: string[], codes: ErrorCodeEntry[] }} registry
 */
export function findErrorCodeViolations(repo, registry) {
    const catalogPath = path.join(repo.root, 'docs/error-codes.md');
    // A duplicate (`replacedBy`) must not be listed, so it is not expected here.
    const ownedCodes = registry.codes.filter(
        (entry) =>
            entry.owner === repo.repoName && entry.replacedBy === undefined,
    );

    if (!fs.existsSync(catalogPath)) {
        return ownedCodes.length === 0
            ? []
            : [
                  `docs/error-codes.md is missing; the registry gives this repo ${ownedCodes.length} code(s).`,
              ];
    }

    const listedCodes = [
        ...fs
            .readFileSync(catalogPath, 'utf8')
            .matchAll(/^\|\s*`([a-z0-9_]+)`\s*\|/gm),
    ].map((match) => match[1]);
    const registryByCode = new Map(
        registry.codes.map((entry) => [entry.code, entry]),
    );

    return [
        ...listedCodes.flatMap((code) => {
            const entry = registryByCode.get(code);

            if (!entry) {
                return [
                    `docs/error-codes.md: \`${code}\` is not in the fleet registry (standards/error-codes.json in app-ui).`,
                ];
            }

            if (entry.replacedBy !== undefined) {
                return [
                    `docs/error-codes.md: \`${code}\` duplicates \`${entry.replacedBy}\`; emit \`${entry.replacedBy}\` instead.`,
                ];
            }

            return entry.owner === repo.repoName ||
                registry.sharedOwners.includes(entry.owner)
                ? []
                : [
                      `docs/error-codes.md: \`${code}\` belongs to ${entry.owner}; reuse it only with the same meaning, or register a code of your own.`,
                  ];
        }),
        ...ownedCodes
            .filter((entry) => !listedCodes.includes(entry.code))
            .map(
                (entry) =>
                    `docs/error-codes.md: \`${entry.code}\` is registered for this repo but not listed.`,
            ),
    ];
}

/**
 * @param {string} root
 * @returns {string | null} `SECURITY.md` from the root or `.github/`
 */
function readSecurityPolicy(root) {
    return (
        readText(root, 'SECURITY.md') ?? readText(root, '.github/SECURITY.md')
    );
}

/**
 * F19: `SECURITY.md` at the root or in `.github/`, with the supported
 * versions and the private reporting channel.
 * @param {string} root
 */
export function findSecurityPolicyViolations(root) {
    const policy = readSecurityPolicy(root);

    if (policy === null) {
        return ['SECURITY.md is missing (standards/templates/SECURITY.md).'];
    }

    return [
        [/^#+ Supported versions$/im, 'no "Supported versions" section'],
        [
            /^#+ Reporting a vulnerability$/im,
            'no "Reporting a vulnerability" section',
        ],
        [
            /private vulnerability reporting/i,
            'does not send reporters to GitHub private vulnerability reporting',
        ],
    ]
        .filter(([pattern]) => !pattern.test(policy))
        .map(([, problem]) => `SECURITY.md: ${problem}.`);
}

/**
 * F20: `docs/runbooks/secrets.md` names every secret of `.env.example` and
 * says what to do after a leak.
 * @param {string} root
 */
export function findSecretsRunbookViolations(root) {
    const runbook = readText(root, 'docs/runbooks/secrets.md');

    if (runbook === null) {
        return [
            'docs/runbooks/secrets.md is missing (standards/templates/runbook-secrets.md).',
        ];
    }

    const secretNames = [
        ...(readText(root, '.env.example') ?? '').matchAll(SECRET_VARIABLE),
    ].map((match) => match[1]);
    const unlisted = [...new Set(secretNames)].filter(
        (name) => !new RegExp(`\\b${name}\\b`).test(runbook),
    );

    return [
        ...unlisted.map(
            (name) =>
                `docs/runbooks/secrets.md does not list ${name} from .env.example.`,
        ),
        ...(/^#+ After a leak$/im.test(runbook)
            ? []
            : ['docs/runbooks/secrets.md has no "After a leak" section.']),
    ];
}

/**
 * F22: `docs/runbooks/backup.md` with what is backed up, the restore steps
 * and the drills; once the CHANGELOG has a stable release, a drill in the
 * last 92 days.
 * @param {string} root
 * @param {string} today - YYYY-MM-DD
 */
export function findBackupRunbookViolations(root, today) {
    const runbook = readText(root, 'docs/runbooks/backup.md');

    if (runbook === null) {
        return [
            'docs/runbooks/backup.md is missing (standards/templates/runbook-backup.md).',
        ];
    }

    const errors = ['What is backed up', 'Restore', 'Restore drills']
        .filter((section) => !new RegExp(`^#+ ${section}$`, 'im').test(runbook))
        .map(
            (section) => `docs/runbooks/backup.md has no "${section}" section.`,
        );
    const drillsSection = runbook.split(/^#+ Restore drills$/im)[1] ?? '';
    const newestDrill = [
        ...drillsSection.matchAll(/^\|\s*(\d{4}-\d{2}-\d{2})\s*\|/gm),
    ]
        .map((match) => match[1])
        .sort()
        .pop();

    if (!hasStableRelease(root)) {
        return errors;
    }

    if (newestDrill === undefined) {
        return [
            ...errors,
            'docs/runbooks/backup.md records no restore drill, and the product has a stable release.',
        ];
    }

    const daysSinceDrill =
        (Date.parse(today) - Date.parse(newestDrill)) / 86_400_000;

    return daysSinceDrill > RESTORE_DRILL_INTERVAL_DAYS
        ? [
              ...errors,
              `the newest restore drill (${newestDrill}) is more than ${RESTORE_DRILL_INTERVAL_DAYS} days old: restore a backup and record the drill in docs/runbooks/backup.md.`,
          ]
        : errors;
}

/** Schema operations in `up()` that break the previous release's code (F21). */
const BREAKING_SCHEMA_OPERATION =
    /->(?:dropColumns?|renameColumn|dropTimestamps|dropSoftDeletes|dropMorphs|dropForeignIdFor|dropConstrainedForeignId|change)\s*\(|Schema::(?:drop|dropIfExists|rename|dropColumns)\s*\(/;

/**
 * F21: migrations added since the latest stable tag whose `up()` drops,
 * renames or changes a column or table carry `// contract: … unused since
 * vX.Y.Z` (a released tag no newer than `latestStableTag`) or
 * `// expand-safe: <why>`, or `// contract: never released`.
 * @param {{ path: string, text: string }[]} newMigrations - Raw PHP, comments kept
 * @param {string[]} releasedTags - Every `v*` tag of the repo
 * @param {string} latestStableTag
 * @returns {string[]}
 */
export function findExpandContractViolations(
    newMigrations,
    releasedTags,
    latestStableTag,
) {
    const tagOrder = (tag) =>
        tag
            .replace(/^v/, '')
            .split(/[.-]/)
            .slice(0, 3)
            .map((part) => Number.parseInt(part, 10));
    const isNotNewer = (tag) => {
        const [first, second] = [tagOrder(tag), tagOrder(latestStableTag)];
        const difference = first.findIndex(
            (part, index) => part !== second[index],
        );

        return difference === -1 || first[difference] < second[difference];
    };

    return newMigrations.flatMap((migration) => {
        const upMatch = /function\s+up\s*\([^)]*\)[^{]*\{/.exec(migration.text);

        if (upMatch === null) {
            return [];
        }

        const upBody = balancedArguments(
            migration.text,
            upMatch.index + upMatch[0].length - 1,
        );

        if (!BREAKING_SCHEMA_OPERATION.test(stripPhpComments(upBody))) {
            return [];
        }

        if (
            /\/\/\s*(?:expand-safe:\s*\S|contract:\s*never released)/.test(
                upBody,
            )
        ) {
            return [];
        }

        const contractTag =
            /\/\/\s*contract:.*\bunused since (v\d+\.\d+\.\d+\S*)/.exec(
                upBody,
            )?.[1];

        if (contractTag === undefined) {
            return [
                `${migration.path}: up() drops, renames or changes a column or table without \`// contract: <column> unused since vX.Y.Z\` or \`// expand-safe: <why>\` (expand / contract, F21).`,
            ];
        }

        return releasedTags.includes(contractTag) && isNotNewer(contractTag)
            ? []
            : [
                  `${migration.path}: \`contract:\` names ${contractTag}, which is not a released tag up to ${latestStableTag}: the code that stopped using the column must already be released.`,
              ];
    });
}

/**
 * Every workflow of the repo as one text (`.github/workflows/*.yml`).
 * @param {string} root
 */
function readWorkflowsText(root) {
    return listFiles(path.join(root, '.github/workflows'), /\.ya?ml$/)
        .map((workflowPath) => fs.readFileSync(workflowPath, 'utf8'))
        .join('\n');
}

/**
 * The sections a Markdown page lacks, as errors naming the page.
 * @param {string} root
 * @param {string} relativePath
 * @param {string[]} sections - Heading texts
 * @param {string} template - Template under `standards/templates/`
 */
function findMissingSections(root, relativePath, sections, template) {
    const page = readText(root, relativePath);

    if (page === null) {
        return [
            `${relativePath} is missing (standards/templates/${template}).`,
        ];
    }

    return sections
        .filter(
            (section) =>
                !new RegExp(
                    `^#+ ${section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
                    'im',
                ).test(page),
        )
        .map((section) => `${relativePath} has no "${section}" section.`);
}

/**
 * @param {string} yamlLine `key: value` or `package-ecosystem: composer`
 * @returns {string}
 */
function dependabotYamlScalar(yamlLine) {
    const separator = yamlLine.indexOf(':');

    if (separator === -1) {
        return '';
    }

    return yamlLine
        .slice(separator + 1)
        .trim()
        .replace(/^["']|["']$/g, '');
}

/**
 * @param {string} directory
 * @returns {string}
 */
function dependabotNormalizeDirectory(directory) {
    const trimmed = directory
        .trim()
        .replace(/^["']|["']$/g, '')
        .replace(/\/\*\*$/, '');

    if (trimmed === '' || trimmed === '.') {
        return '/';
    }

    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

/**
 * Splits the `updates:` sequence into raw YAML blocks (key order ignored).
 * @param {string} dependabotText
 * @returns {string[]}
 */
function splitDependabotUpdateBlocks(dependabotText) {
    const lines = dependabotText.split('\n');
    /** @type {string[][]} */
    const blocks = [];
    /** @type {string[] | null} */
    let current = null;
    let isInUpdates = false;

    for (const line of lines) {
        if (/^updates:\s*$/.test(line)) {
            isInUpdates = true;

            continue;
        }

        if (!isInUpdates) {
            continue;
        }

        if (line.trim() !== '' && !/^\s/.test(line)) {
            break;
        }

        if (/^ {2}- /.test(line)) {
            if (current !== null) {
                blocks.push(current);
            }

            current = [line];

            continue;
        }

        if (current !== null && /^\s{4,}\S/.test(line)) {
            current.push(line);
        }
    }

    if (current !== null) {
        blocks.push(current);
    }

    return blocks.map((blockLines) => blockLines.join('\n'));
}

/**
 * @param {string} blockText
 * @returns {{ ecosystem: string, directories: string[], excludePaths: string[] }}
 */
function parseDependabotUpdateBlock(blockText) {
    /** @type {{ ecosystem: string, directories: string[], excludePaths: string[] }} */
    const parsed = {
        ecosystem: '',
        directories: [],
        excludePaths: [],
    };
    let isInExcludePaths = false;
    let isInDirectories = false;

    for (const line of blockText.split('\n')) {
        const trimmed = line.trim();

        if (trimmed.startsWith('#')) {
            continue;
        }

        const itemPayload = trimmed.replace(/^-\s+/, '');

        if (itemPayload.startsWith('package-ecosystem:')) {
            parsed.ecosystem = dependabotYamlScalar(itemPayload);
            isInExcludePaths = false;
            isInDirectories = false;

            continue;
        }

        if (itemPayload.startsWith('directory:')) {
            parsed.directories.push(
                dependabotNormalizeDirectory(dependabotYamlScalar(itemPayload)),
            );
            isInExcludePaths = false;
            isInDirectories = false;

            continue;
        }

        if (trimmed === 'directories:') {
            isInDirectories = true;
            isInExcludePaths = false;

            continue;
        }

        if (trimmed === 'exclude-paths:') {
            isInExcludePaths = true;
            isInDirectories = false;

            continue;
        }

        if (isInDirectories && trimmed.startsWith('- ')) {
            parsed.directories.push(
                dependabotNormalizeDirectory(trimmed.slice(2)),
            );

            continue;
        }

        if (isInExcludePaths && trimmed.startsWith('- ')) {
            parsed.excludePaths.push(
                trimmed.slice(2).replace(/^["']|["']$/g, ''),
            );

            continue;
        }

        if (trimmed !== '') {
            isInExcludePaths = false;
            isInDirectories = false;
        }
    }

    return parsed;
}

/**
 * Each Dependabot version update block (every directory in a `directories` list
 * becomes its own entry with the same exclude-paths).
 * @param {string} dependabotText
 * @returns {{ ecosystem: string, directory: string, excludePaths: string[] }[]}
 */
export function parseDependabotUpdateEntries(dependabotText) {
    /** @type {{ ecosystem: string, directory: string, excludePaths: string[] }[]} */
    const entries = [];

    for (const blockText of splitDependabotUpdateBlocks(dependabotText)) {
        const block = parseDependabotUpdateBlock(blockText);

        if (block.ecosystem === '') {
            continue;
        }

        const directories =
            block.directories.length > 0 ? block.directories : ['/'];

        for (const directory of directories) {
            entries.push({
                ecosystem: block.ecosystem,
                directory,
                excludePaths: [...block.excludePaths],
            });
        }
    }

    return entries;
}

/**
 * True when a Dependabot update `directory` can reach files under the fixture root.
 * @param {string} updateDirectory
 * @param {string} fixtureGlob
 */
export function dependabotUpdateOverlapsFixture(updateDirectory, fixtureGlob) {
    const fixtureRoot = fixtureGlob.replace(/\/\*\*$/, '');
    const scopedDirectory =
        updateDirectory === '/' || updateDirectory === ''
            ? '.'
            : updateDirectory.replace(/^\//, '').replace(/\/$/, '');

    if (scopedDirectory === '.') {
        return true;
    }

    const fixtureFromScope = path.posix.relative(scopedDirectory, fixtureRoot);
    const scopeFromFixture = path.posix.relative(fixtureRoot, scopedDirectory);
    const isFixtureUnderScope =
        fixtureFromScope === '' ||
        (!fixtureFromScope.startsWith('..') &&
            !path.posix.isAbsolute(fixtureFromScope));
    const isScopeUnderFixture =
        scopeFromFixture === '' ||
        (!scopeFromFixture.startsWith('..') &&
            !path.posix.isAbsolute(scopeFromFixture));

    return isFixtureUnderScope || isScopeUnderFixture;
}

/**
 * Exclude glob for a fixture root, relative to a Dependabot update directory.
 * @param {string} updateDirectory
 * @param {string} fixtureGlob
 */
export function dependabotExcludeGlobForFixtureRoot(
    updateDirectory,
    fixtureGlob,
) {
    const fixtureRoot = fixtureGlob.replace(/\/\*\*$/, '');
    const directory =
        updateDirectory === '/' || updateDirectory === ''
            ? '.'
            : updateDirectory.replace(/^\//, '').replace(/\/$/, '');

    if (directory === '.') {
        return fixtureGlob;
    }

    const fixtureFromScope = path.posix.relative(directory, fixtureRoot);

    if (
        fixtureFromScope.startsWith('..') &&
        dependabotUpdateOverlapsFixture(updateDirectory, fixtureGlob)
    ) {
        return '**';
    }

    const relativeRoot = path.posix.relative(directory, fixtureRoot);

    return relativeRoot === '' ? '**' : `${relativeRoot}/**`;
}

/**
 * Lock file paths to verify with git check-ignore under a fixture root.
 * @param {string} repoRoot
 * @param {string} fixtureGlob
 * @param {string} lockKind
 * @returns {string[]}
 */
export function fixtureLockProbePaths(repoRoot, fixtureGlob, lockKind) {
    const fixtureRoot = fixtureGlob.replace(/\/\*\*$/, '');
    /** @type {Set<string>} */
    const probes = new Set([
        `${fixtureRoot}/${lockKind}`,
        `${fixtureRoot}/nested/${lockKind}`,
        `${fixtureRoot}/deep/nested/${lockKind}`,
    ]);
    const fixtureAbsolute = path.join(repoRoot, fixtureRoot);

    if (fs.existsSync(fixtureAbsolute)) {
        collectFixtureLockFiles(fixtureAbsolute, fixtureRoot, lockKind, probes);
    }

    return [...probes];
}

/**
 * @param {string} absoluteDirectory
 * @param {string} relativePrefix
 * @param {string} lockKind
 * @param {Set<string>} probes
 */
function collectFixtureLockFiles(
    absoluteDirectory,
    relativePrefix,
    lockKind,
    probes,
) {
    for (const directoryEntry of fs.readdirSync(absoluteDirectory, {
        withFileTypes: true,
    })) {
        const relativePath = path.posix.join(
            relativePrefix,
            directoryEntry.name,
        );

        if (directoryEntry.isFile() && directoryEntry.name === lockKind) {
            probes.add(relativePath);
        }

        if (directoryEntry.isDirectory()) {
            collectFixtureLockFiles(
                path.join(absoluteDirectory, directoryEntry.name),
                relativePath,
                lockKind,
                probes,
            );
        }
    }
}

/**
 * Whether committed `.gitignore` rules would ignore a tracked-path probe file.
 * Uses `git check-ignore` so negations and order match Git, not substring tests.
 * @param {string} gitignoreText
 * @param {string} relativePath forward-slash path under the repo root
 */
export function gitignoreIgnoresCommittedPath(gitignoreText, relativePath) {
    const repositoryRoot = fs.mkdtempSync(
        path.join(os.tmpdir(), 'qiick-gitignore-'),
    );

    try {
        fs.writeFileSync(
            path.join(repositoryRoot, '.gitignore'),
            gitignoreText,
        );
        const probePath = path.join(repositoryRoot, ...relativePath.split('/'));
        fs.mkdirSync(path.dirname(probePath), { recursive: true });
        fs.writeFileSync(probePath, '');
        spawnSync('git', ['init', '-q'], { cwd: repositoryRoot });
        const ignored = spawnSync(
            'git',
            ['check-ignore', '-q', '--', relativePath],
            { cwd: repositoryRoot },
        );

        return ignored.status === 0;
    } finally {
        fs.rmSync(repositoryRoot, { recursive: true, force: true });
    }
}

/**
 * @param {string[]} fixturePaths
 * @returns {string[]}
 */
export function validateSupplyChainFixturePaths(fixturePaths) {
    /** @type {string[]} */
    const errors = [];

    for (const fixturePath of fixturePaths) {
        if (
            fixturePath.includes('..') ||
            !fixturePath.endsWith('/**') ||
            fixturePath.startsWith('/')
        ) {
            errors.push(
                `supplyChainFixturePaths: \`${fixturePath}\` must be a repo-relative directory glob ending in /** without .. segments.`,
            );
        }
    }

    return errors;
}

/**
 * F24: audits in CI, Dependabot for every ecosystem, lock files in products,
 * provenance for pushed images.
 * @param {RepoSnapshot} repo
 */
export function findSupplyChainViolations(repo) {
    /** @type {string[]} */
    const errors = [];
    const workflows = readWorkflowsText(repo.root);
    const hasPackageJson = readText(repo.root, 'package.json') !== null;

    if (!/composer audit/.test(workflows)) {
        errors.push('no workflow runs `composer audit`.');
    }

    if (hasPackageJson && !/(?:npm|pnpm) audit/.test(workflows)) {
        errors.push(
            'no workflow runs `npm audit --omit=dev --audit-level=high`.',
        );
    }

    const dependabot =
        readText(repo.root, '.github/dependabot.yml') ??
        readText(repo.root, '.github/dependabot.yaml');
    const ecosystems = [
        'composer',
        'github-actions',
        ...(hasPackageJson ? ['npm'] : []),
    ];

    if (dependabot === null) {
        errors.push('.github/dependabot.yml is missing.');
    } else {
        for (const ecosystem of ecosystems) {
            if (
                !new RegExp(
                    `package-ecosystem:\\s*["']?${ecosystem}["']?`,
                ).test(dependabot)
            ) {
                errors.push(
                    `.github/dependabot.yml does not update \`${ecosystem}\`.`,
                );
            }
        }
    }

    if (repo.kind === 'app' && readText(repo.root, 'composer.lock') === null) {
        errors.push('composer.lock is not committed.');
    }

    if (
        /docker\/build-push-action@/.test(workflows) &&
        /push:\s*(?:true|\$\{\{)/.test(workflows) &&
        !attestationStepKinds(workflows).includes('provenance')
    ) {
        errors.push(
            'a workflow pushes a Docker image without `actions/attest-build-provenance` (or `actions/attest`).',
        );
    }

    const fixturePaths = repo.supplyChainFixturePaths ?? [];

    if (fixturePaths.length === 0) {
        return errors;
    }

    errors.push(...validateSupplyChainFixturePaths(fixturePaths));

    const gitignore = readText(repo.root, '.gitignore') ?? '';

    if (dependabot !== null) {
        const updateEntries = parseDependabotUpdateEntries(dependabot);

        for (const entry of updateEntries) {
            for (const fixturePath of fixturePaths) {
                if (
                    !dependabotUpdateOverlapsFixture(
                        entry.directory,
                        fixturePath,
                    )
                ) {
                    continue;
                }

                const requiredExclude = dependabotExcludeGlobForFixtureRoot(
                    entry.directory,
                    fixturePath,
                );

                if (!entry.excludePaths.includes(requiredExclude)) {
                    errors.push(
                        `.github/dependabot.yml: \`${entry.ecosystem}\` at \`${entry.directory}\` must list \`exclude-paths\` entry \`${requiredExclude}\` for fixture lock files.`,
                    );
                }
            }
        }
    }

    const lockKinds = [
        'composer.lock',
        'package-lock.json',
        'pnpm-lock.yaml',
        'yarn.lock',
    ];

    for (const fixturePath of fixturePaths) {
        const fixtureRoot = fixturePath.replace(/\/\*\*$/, '');

        for (const lockKind of lockKinds) {
            const probePaths = fixtureLockProbePaths(
                repo.root,
                fixturePath,
                lockKind,
            );

            for (const probePath of probePaths) {
                if (!gitignoreIgnoresCommittedPath(gitignore, probePath)) {
                    errors.push(
                        `.gitignore must ignore \`${lockKind}\` under \`${fixtureRoot}\` (for example \`${probePath}\`) so Scorecard/OSV skips fixture locks (supply-chain standard).`,
                    );

                    break;
                }
            }
        }
    }

    return errors;
}

/** Boot calls every product makes (F25), as `[pattern, call]`. */
const STRICT_BOOT_CALLS = [
    [
        /Model::shouldBeStrict\(/,
        'Model::shouldBeStrict(! app()->isProduction())',
    ],
    [
        /DB::prohibitDestructiveCommands\(/,
        'DB::prohibitDestructiveCommands(app()->isProduction())',
    ],
    [
        /URL::forceHttps\(|URL::forceScheme\(\s*['"]https/,
        'URL::forceHttps(app()->isProduction())',
    ],
    [
        /Date::use\(\s*CarbonImmutable::class/,
        'Date::use(CarbonImmutable::class)',
    ],
    [/Password::defaults\(/, 'Password::defaults(…)'],
];

/**
 * F25: strict boot in products, no stray requests or processes in tests.
 * @param {RepoSnapshot} repo
 */
export function findStrictLaravelViolations(repo) {
    const providers = repo.sourceFiles
        .filter((file) => file.path.startsWith('app/Providers/'))
        .map((file) => file.text)
        .join('\n');
    const tests = repo.testFiles.map((file) => file.text).join('\n');

    return [
        ...(repo.kind === 'app'
            ? STRICT_BOOT_CALLS.filter(
                  ([pattern]) => !pattern.test(providers),
              ).map(([, call]) => `app/Providers/ never calls ${call}.`)
            : []),
        ...['Http::preventStrayRequests()', 'Process::preventStrayProcesses()']
            .filter((call) => !tests.includes(call.replace('()', '(')))
            .map((call) => `the test setup never calls ${call}.`),
    ];
}

/**
 * F26: Excubia required, configured without a token, scheduled, and health routes.
 * @param {RepoSnapshot} repo
 */
export function findObservabilityViolations(repo) {
    /** @type {string[]} */
    const errors = [];
    const composer = JSON.parse(readText(repo.root, 'composer.json') ?? '{}');

    if (!Object.hasOwn(composer.require ?? {}, 'qiick/excubia-core')) {
        errors.push(
            'composer.json does not require qiick/excubia-core (not in require-dev).',
        );
    }

    const excubiaConfig = readText(repo.root, 'excubia.json');

    if (excubiaConfig === null) {
        errors.push('excubia.json is missing.');
    } else if (/"token"\s*:/.test(excubiaConfig)) {
        errors.push('excubia.json holds an app token: use EXCUBIA_APP_TOKEN.');
    }

    if (
        !repo.scheduleFiles.some((file) =>
            /excubia:(?:check|push)/.test(file.text),
        )
    ) {
        errors.push('the schedule never runs `excubia:check`.');
    }

    const routes = listFiles(path.join(repo.root, 'routes'), /\.php$/)
        .map((routePath) => fs.readFileSync(routePath, 'utf8'))
        .join('\n');

    for (const endpoint of ['health/live', 'health/ready']) {
        if (!routes.includes(endpoint)) {
            errors.push(`no route serves /${endpoint}.`);
        }
    }

    return errors;
}

/**
 * F27: a public API is versioned, described in OpenAPI and tested against it.
 * @param {RepoSnapshot} repo
 */
export function findPublicApiViolations(repo) {
    const apiRoutes = readText(repo.root, 'routes/api.php');

    if (apiRoutes === null) {
        return [];
    }

    /** @type {string[]} */
    const errors = [];
    const openApiFiles = listFiles(
        path.join(repo.root, 'resources/openapi'),
        /-v\d+\.(?:ya?ml|json)$/,
    );

    if (openApiFiles.length === 0) {
        errors.push(
            'routes/api.php exists but resources/openapi/<api>-v<N>.yaml does not.',
        );
    }

    if (!repo.testFiles.some((file) => /openapi/i.test(file.text))) {
        errors.push('no test compares the routes with the OpenAPI file.');
    }

    if (!/['"]v\d+['"]|\/v\d+\//.test(apiRoutes)) {
        errors.push(
            'routes/api.php has no `v<N>` prefix: version the API in its path.',
        );
    }

    return errors;
}

/**
 * The jobs of a block-style workflow, each with its own lines.
 * @param {string} workflow
 * @returns {{ name: string, text: string }[]}
 */
function workflowJobs(workflow) {
    const jobsBlock =
        workflow.match(/^jobs:[ \t]*\n((?:(?: {2,}[^\n]*)?\n?)*)/m)?.[1] ?? '';

    return jobsBlock
        .split(/^(?= {2}[\w-]+:[ \t]*$)/m)
        .filter((text) => /^ {2}[\w-]+:/.test(text))
        .map((text) => ({ name: text.match(/^ {2}([\w-]+):/)[1], text }));
}

/**
 * The `permissions:` written at an indent (`''` for the workflow, four
 * spaces for a job): `write-all` / `read-all` as given, a mapping as an
 * object, null when there is none.
 * @param {string} text
 * @param {string} indent
 * @returns {string | Record<string, string> | null}
 */
function permissionsAt(text, indent) {
    const match = text.match(
        new RegExp(
            `^${indent}permissions:[ \\t]*([^#\\n]*?)[ \\t]*(?:#[^\\n]*)?\\n((?:^${indent} {2,}[^\\n]*\\n?)*)`,
            'm',
        ),
    );

    if (match === null) {
        return null;
    }

    const inlineValue = match[1].replace(/^["']|["']$/g, '');

    // `{}` and `{ contents: write }` are mappings too: an empty one grants nothing.
    if (inlineValue.startsWith('{')) {
        return Object.fromEntries(
            [...inlineValue.matchAll(/([\w-]+)\s*:\s*([\w-]+)/g)].map(
                ([, scope, access]) => [scope, access],
            ),
        );
    }

    if (inlineValue !== '') {
        return inlineValue;
    }

    return Object.fromEntries(
        [...match[2].matchAll(/^\s+([\w-]+):\s*([\w-]+)/gm)].map(
            ([, scope, access]) => [scope, access],
        ),
    );
}

/** The permissions the `release-sbom.yml` caller job must grant (F36). */
const RELEASE_SBOM_PERMISSIONS = ['contents', 'id-token', 'attestations'];

/**
 * F36: the exact job that calls `release-sbom.yml` runs on `release:
 * published` and grants `contents`, `id-token` and `attestations: write`
 * (its own `permissions`, else the workflow's); a reusable workflow cannot
 * raise them, and a grant on a sibling job does not reach it.
 * @param {string} root
 */
export function findReleaseProvenanceViolations(root) {
    /** @type {string[]} */
    const errors = [];
    let callerCount = 0;

    for (const workflowPath of listFiles(
        path.join(root, '.github/workflows'),
        /\.ya?ml$/,
    )) {
        // CRLF checkouts parse like LF ones.
        const workflow = fs
            .readFileSync(workflowPath, 'utf8')
            .replace(/\r\n?/g, '\n');
        const relativePath = path.relative(root, workflowPath);

        for (const job of workflowJobs(workflow)) {
            if (
                !/^ {4}uses:\s*(?:qiick-io\/app-ui\/|\.\/)\.github\/workflows\/release-sbom\.yml/m.test(
                    job.text,
                )
            ) {
                continue;
            }

            callerCount += 1;

            if (
                !hasWorkflowEventValue(
                    workflow,
                    'release',
                    'types',
                    'published',
                )
            ) {
                errors.push(
                    `${relativePath}: job \`${job.name}\` calls release-sbom.yml, but the workflow does not run on \`release: types: [published]\`.`,
                );
            }

            const permissions =
                permissionsAt(job.text, '    ') ?? permissionsAt(workflow, '');
            const missing = RELEASE_SBOM_PERMISSIONS.filter(
                (scope) =>
                    permissions !== 'write-all' &&
                    (typeof permissions !== 'object' ||
                        permissions === null ||
                        permissions[scope] !== 'write'),
            );

            if (missing.length > 0) {
                errors.push(
                    `${relativePath}: job \`${job.name}\` must grant ${missing.map((scope) => `\`${scope}: write\``).join(', ')} to release-sbom.yml.`,
                );
            }
        }
    }

    return callerCount === 0
        ? [
              'no workflow calls release-sbom.yml on `release: published` (SBOM and provenance).',
          ]
        : errors;
}

/**
 * F37, once the CHANGELOG has a stable release: the privacy page has the
 * records of processing and privacy by default; every package eraser has
 * an exporter of the same name.
 * @param {RepoSnapshot} repo
 */
export function findGdprViolations(repo) {
    if (!isLegalGateOpen(repo)) {
        return [];
    }

    if (repo.kind === 'app') {
        return findMissingSections(
            repo.root,
            'docs/privacy.md',
            ['Records of processing', 'Privacy by default'],
            'privacy.md',
        );
    }

    const sourcePaths = new Set(repo.sourceFiles.map((file) => file.path));
    const erasers = [...sourcePaths]
        .map((sourcePath) =>
            /^src\/Erasure\/(\w+)Eraser\.php$/.exec(sourcePath),
        )
        .filter((match) => match !== null);
    const missingExporters = erasers
        .filter(
            (match) => !sourcePaths.has(`src/Export/${match[1]}Exporter.php`),
        )
        .map(
            (match) =>
                `${match[0]} has no src/Export/${match[1]}Exporter.php (GDPR Art. 15 / 20 export).`,
        );
    // The export conformance test runs both classes, so it can prove the
    // exporter returns exactly the eraser's stores.
    const untestedExporters = erasers
        .filter((match) =>
            sourcePaths.has(`src/Export/${match[1]}Exporter.php`),
        )
        .filter(
            (match) =>
                !repo.testFiles.some(
                    (file) =>
                        file.text.includes(`${match[1]}Exporter`) &&
                        file.text.includes(`${match[1]}Eraser`),
                ),
        )
        .map(
            (match) =>
                `src/Export/${match[1]}Exporter.php has no test that runs it next to ${match[1]}Eraser (same stores, a basis on every store).`,
        );

    return [...missingExporters, ...untestedExporters];
}

/**
 * F38, once the CHANGELOG has a stable release: every supported row of
 * `SECURITY.md`'s **Supported versions** table has a real end date or, for the
 * current major, the period after the next one; a **Security updates** section
 * says how fixes ship.
 * @param {RepoSnapshot} repo
 */
export function findCyberResilienceViolations(repo) {
    const policy = readSecurityPolicy(repo.root);

    if (policy === null || !isLegalGateOpen(repo)) {
        return [];
    }

    const supportedVersions =
        policy.split(/^#+ Supported versions$/im)[1]?.split(/^#+ /m)[0] ?? '';
    // `2030-13-01` is date-shaped but invalid: check the timestamp before formatting it.
    const isCalendarDate = (text) => {
        const timestamp = Date.parse(`${text}T00:00:00Z`);

        return (
            /^\d{4}-\d{2}-\d{2}$/.test(text) &&
            Number.isFinite(timestamp) &&
            new Date(timestamp).toISOString().startsWith(text)
        );
    };
    const supportedRows = supportedVersions
        .split('\n')
        .map(markdownTableCells)
        .filter((cells) => cells !== null && /^yes\b/i.test(cells[1] ?? ''));

    return [
        ...(supportedRows.length === 0
            ? [
                  'SECURITY.md: "Supported versions" has no supported row (a table row whose second column starts with "Yes").',
              ]
            : []),
        ...supportedRows
            .filter(
                (cells) =>
                    !cells.some(
                        (cell) =>
                            isCalendarDate(cell) ||
                            /^6 months after the next major version ships\.?$/i.test(
                                cell,
                            ),
                    ),
            )
            .map(
                (cells) =>
                    `SECURITY.md: supported line "${cells[0]}" has no valid end date (YYYY-MM-DD, or "6 months after the next major version ships" for the current major).`,
            ),
        ...(/^#+ Security updates$/im.test(policy)
            ? []
            : ['SECURITY.md: no "Security updates" section.']),
    ];
}

/**
 * The top-level `openapi` version of a document: JSON parsed, YAML read
 * from its unindented `openapi:` key, so a comment or nested value never
 * counts.
 * @param {string} text
 * @returns {string | null}
 */
export function openApiDocumentVersion(text) {
    if (text.trimStart().startsWith('{')) {
        try {
            const version = JSON.parse(text).openapi;

            return typeof version === 'string' ? version : null;
        } catch {
            return null;
        }
    }

    return (
        text.match(
            /^openapi:[ \t]*["']?([^"'\s#]+)["']?[ \t]*(?:#.*)?$/m,
        )?.[1] ?? null
    );
}

/**
 * F39: every versioned OpenAPI file declares 3.1.x.
 * @param {string} root
 */
export function findOpenApiVersionViolations(root) {
    return listFiles(
        path.join(root, 'resources/openapi'),
        /-v\d+\.(?:ya?ml|json)$/,
    )
        .filter(
            (openApiPath) =>
                !/^3\.1\.\d+$/.test(
                    openApiDocumentVersion(
                        fs.readFileSync(openApiPath, 'utf8'),
                    ) ?? '',
                ),
        )
        .map(
            (openApiPath) =>
                `${path.relative(root, openApiPath)} does not declare \`openapi: 3.1.x\`.`,
        );
}

/** Composer packages that give a product AI features (F40). */
const AI_COMPOSER_PACKAGE = /^(?:laravel\/ai|prism-php\/prism|openai-php\/.+)$/;

/**
 * F40, once the CHANGELOG has a stable release: the accessibility
 * statement, and the AI transparency statement when the product has AI
 * features.
 * @param {RepoSnapshot} repo
 */
export function findStatementViolations(repo) {
    if (!isLegalGateOpen(repo)) {
        return [];
    }

    const composer = JSON.parse(readText(repo.root, 'composer.json') ?? '{}');
    const hasAiFeatures =
        repo.sourceFiles.some((file) => file.path.startsWith('app/Ai/')) ||
        Object.keys(composer.require ?? {}).some((name) =>
            AI_COMPOSER_PACKAGE.test(name),
        );

    return [
        ...findMissingSections(
            repo.root,
            'docs/accessibility-statement.md',
            [
                'Conformance status',
                'Known limitations',
                'How it was tested',
                'Feedback',
            ],
            'accessibility-statement.md',
        ),
        ...(hasAiFeatures
            ? findMissingSections(
                  repo.root,
                  'docs/ai-transparency.md',
                  [
                      'AI features',
                      'Providers and data',
                      'How users are told',
                      'Operator duties',
                  ],
                  'ai-transparency.md',
              )
            : []),
    ];
}

/**
 * F42: one row per OWASP API Top 10 2023 risk and 2025 CWE Top 25 weakness
 * of the template, each with a status and evidence, and an issue per Gap.
 * @param {string} root
 */
export function findTraceabilityViolations(root) {
    const relativePath = 'docs/security-traceability.md';
    const page = readText(root, relativePath);

    if (page === null) {
        return [
            `${relativePath} is missing (standards/templates/security-traceability.md).`,
        ];
    }

    const idPattern = /^(?:API\d+:2023|CWE-\d+)$/;
    const rowsOf = (text) =>
        text
            .split('\n')
            .map((line) =>
                markdownTableCells(line.replace(/<!--[\s\S]*?-->/g, '')),
            )
            .filter(
                (cells) => cells !== null && idPattern.test(cells[0] ?? ''),
            );
    const expectedIds = rowsOf(
        fs.readFileSync(
            path.join(standardsRoot, 'templates/security-traceability.md'),
            'utf8',
        ),
    ).map((cells) => cells[0]);
    const rows = rowsOf(page);
    const statuses = ['Covered', 'Partial', 'Not applicable', 'Gap'];
    /** @type {string[]} */
    const errors = [];
    const countById = new Map();

    for (const [id, , status, evidence] of rows) {
        countById.set(id, (countById.get(id) ?? 0) + 1);

        if (!statuses.includes(status)) {
            errors.push(
                `${relativePath}: ${id} has status "${status ?? ''}" (${statuses.join(', ')}).`,
            );
        }

        if (!evidence) {
            errors.push(`${relativePath}: ${id} has no evidence.`);
        }

        // A sensitive gap is tracked in a private advisory, never in a public issue (F19).
        if (
            status === 'Gap' &&
            !/(?:^|\s)#\d+\b|github\.com\/[^\s)]+\/issues\/\d+|\bGHSA(?:-[23456789cfghjmpqrvwx]{4}){3}\b|\bprivate advisory\b/i.test(
                evidence ?? '',
            )
        ) {
            errors.push(
                `${relativePath}: ${id} is a Gap without an issue or a private advisory reference.`,
            );
        }
    }

    for (const id of expectedIds) {
        const count = countById.get(id) ?? 0;

        if (count !== 1) {
            errors.push(
                `${relativePath}: ${id} is listed ${count} times (exactly once).`,
            );
        }
    }

    return errors;
}

/**
 * F43: governance, Contributor Covenant 2.1 and contributing files. The
 * OpenSSF Best Practices badge is review evidence: a link cannot tell a
 * passing project from one in progress.
 * @param {string} root
 */
export function findGovernanceViolations(root) {
    const readCommunityFile = (name) =>
        readText(root, name) ??
        readText(root, `.github/${name}`) ??
        readText(root, `docs/${name}`);
    const codeOfConduct = readCommunityFile('CODE_OF_CONDUCT.md');

    return [
        ...['GOVERNANCE.md', 'CODE_OF_CONDUCT.md', 'CONTRIBUTING.md']
            .filter((name) => readCommunityFile(name) === null)
            .map((name) => `${name} is missing (standards/templates/${name}).`),
        ...(codeOfConduct !== null &&
        !(
            /Contributor Covenant/.test(codeOfConduct) &&
            /version 2\.1|\/version\/2\/1\//.test(codeOfConduct)
        )
            ? ['CODE_OF_CONDUCT.md is not the Contributor Covenant 2.1.']
            : []),
    ];
}

/** Placeholder tokens that mean the Regulatory role section is not filled in. */
const CRA_PLACEHOLDER_TOKEN =
    /\b(?:TBD|TODO|TBC|FIXME|XXX|placeholder|lorem ipsum)\b/i;

/**
 * Ignore example fences and comments before reading the governance fields.
 * A fence closes only with the same marker and at least the opening length.
 * @param {string} governance
 * @returns {string[]}
 */
function readVisibleGovernanceLines(governance) {
    const visibleLines = [];
    let fenceMarker = '';
    let hasOpenComment = false;

    for (const line of governance.split(/\r?\n/)) {
        const fence = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);

        if (fenceMarker) {
            if (fence?.[1].startsWith(fenceMarker) && !fence[2].trim()) {
                fenceMarker = '';
            }

            continue;
        }

        if (
            !hasOpenComment &&
            fence &&
            (fence[1][0] === '~' || !fence[2].includes('`'))
        ) {
            fenceMarker = fence[1];
            continue;
        }

        const lineWithoutClosedComments = (
            (hasOpenComment ? '<!--' : '') + line
        ).replace(/<!--.*?-->/g, '');
        const commentStart = lineWithoutClosedComments.indexOf('<!--');
        hasOpenComment = commentStart !== -1;
        visibleLines.push(
            hasOpenComment
                ? lineWithoutClosedComments.slice(0, commentStart)
                : lineWithoutClosedComments,
        );
    }

    return visibleLines;
}

/**
 * F57: GOVERNANCE.md Regulatory role records the current CRA classification,
 * contingent Art. 14 reporting and revisit triggers (decision 2026-12-10).
 * A missing GOVERNANCE.md is an F57 finding (and F43's) so private repos can
 * diverge both. The check verifies the documented fields, leaving the legal
 * classification and adequacy of the reporting assignment to review.
 * @param {string} root
 */
export function findCraClassificationViolations(root) {
    const governance =
        readText(root, 'GOVERNANCE.md') ??
        readText(root, '.github/GOVERNANCE.md') ??
        readText(root, 'docs/GOVERNANCE.md');

    if (governance === null) {
        return [
            'GOVERNANCE.md is missing (record CRA classification under F57, or diverge F57 with F43 for a private repository).',
        ];
    }

    const lines = readVisibleGovernanceLines(governance);
    const headingPattern =
        /^ {0,3}(#{1,6})(?:[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*)?$/;
    const headings = lines.flatMap((line, position) => {
        const heading = headingPattern.exec(line);

        return heading
            ? [{ level: heading[1].length, title: heading[2] ?? '', position }]
            : [];
    });
    const sectionIndex = headings.findIndex(
        ({ title }) => title.toLowerCase() === 'regulatory role',
    );

    if (sectionIndex === -1) {
        return ['GOVERNANCE.md has no "Regulatory role" section (F57).'];
    }

    const section = headings[sectionIndex];
    const followingHeadings = headings.slice(sectionIndex + 1);
    const sectionEnd =
        followingHeadings.find(({ level }) => level <= section.level)
            ?.position ?? lines.length;
    const visibleSection = lines
        .slice(section.position + 1, sectionEnd)
        .join('\n')
        .trim();

    if (visibleSection === '') {
        return ['GOVERNANCE.md "Regulatory role" has no content.'];
    }

    const fieldHeadings = followingHeadings.filter(
        ({ position }) => position < sectionEnd,
    );
    const requiredFields = [
        'Current classification',
        'Reporting owner',
        'Revisit triggers',
    ];

    return [
        ...(CRA_PLACEHOLDER_TOKEN.test(visibleSection)
            ? ['GOVERNANCE.md "Regulatory role" still contains a placeholder.']
            : []),
        ...requiredFields.flatMap((fieldName) => {
            const field = fieldHeadings.find(
                ({ title }) => title.toLowerCase() === fieldName.toLowerCase(),
            );
            const nextPeerHeading =
                field &&
                fieldHeadings.find(
                    ({ level, position }) =>
                        position > field.position && level <= field.level,
                );
            const hasFieldContent =
                field &&
                lines
                    .slice(
                        field.position + 1,
                        nextPeerHeading?.position ?? sectionEnd,
                    )
                    .some(
                        (line) =>
                            /[\p{L}\p{N}]/u.test(line) &&
                            !headingPattern.test(line),
                    );

            return hasFieldContent
                ? []
                : [
                      `GOVERNANCE.md "Regulatory role" needs a populated "${fieldName}" subheading.`,
                  ];
        }),
    ];
}

/**
 * F28: a product with a UI runs the shared UI checks and has browser tests.
 * @param {RepoSnapshot} repo
 */
export function findUiQualityViolations(repo) {
    if (!repo.hasUi) {
        return [];
    }

    const workflows = readWorkflowsText(repo.root);

    return [
        ...['ui-quality.yml', 'drift-check.yml']
            .filter(
                (workflow) =>
                    !new RegExp(
                        `qiick-io/app-ui/\\.github/workflows/${workflow.replace('.', '\\.')}@`,
                    ).test(workflows),
            )
            .map((workflow) => `no workflow calls the shared ${workflow}.`),
        ...(repo.testFiles.some((file) =>
            file.path.startsWith('tests/Browser/'),
        )
            ? []
            : ['tests/Browser/ has no browser test.']),
    ];
}

/**
 * F8: a package whose migrations declare foreign keys proves on the migrated
 * database that each one has an index (`SchemaInspector::foreignKeysWithoutIndex()`,
 * the code conformance C76 runs in products), so the package matrix checks it
 * on SQLite, MySQL, MariaDB and PostgreSQL.
 * @param {RepoSnapshot} repo
 */
export function findForeignKeyIndexTestViolations(repo) {
    const hasForeignKeys = repo.migrationFiles.some((file) =>
        /->(?:constrained|foreign|references)\(/.test(file.text),
    );
    const hasForeignKeyIndexTest = repo.testFiles.some(
        (file) =>
            !file.path.startsWith('tests/Conformance/') &&
            file.text.includes('foreignKeysWithoutIndex'),
    );

    return repo.kind === 'package' && hasForeignKeys && !hasForeignKeyIndexTest
        ? [
              'the migrations declare foreign keys but no test calls SchemaInspector::foreignKeysWithoutIndex() (standards/php/ForeignKeyIndexTest.php).',
          ]
        : [];
}

/**
 * Divergence errors: unknown id, missing metadata, past review date.
 * @param {Record<string, unknown>} divergences
 * @param {string} today - YYYY-MM-DD
 */
export function findDivergenceErrors(divergences, today) {
    return Object.entries(divergences).flatMap(([id, divergence]) => {
        if (!CONVENTION_IDS.includes(id)) {
            return [`conventions.divergences: unknown convention id "${id}".`];
        }

        const isComplete =
            typeof divergence === 'object' &&
            divergence !== null &&
            ['reason', 'decision', 'review_by'].every(
                (field) =>
                    typeof divergence[field] === 'string' &&
                    divergence[field].trim() !== '',
            );

        if (!isComplete) {
            return [
                `conventions.divergences.${id} needs reason, decision and review_by.`,
            ];
        }

        if (!ISO_DATE.test(divergence.review_by)) {
            return [
                `conventions.divergences.${id}.review_by is not YYYY-MM-DD.`,
            ];
        }

        return divergence.review_by < today
            ? [
                  `conventions.divergences.${id} expired on ${divergence.review_by}: align the repo or renew the exception with a new decision.`,
              ]
            : [];
    });
}

/**
 * Product UI rules always run in products. The other rules require a
 * `conventions` object.
 * @param {string} targetRoot
 * @param {{ package?: boolean, app?: boolean, uiPreset?: string, conventions?: { divergences?: Record<string, unknown>, site?: boolean, adopted?: string[] } }} config
 * @param {{ today?: string, checks?: ConventionCheck[] }} [options]
 * @returns {string[]}
 */
export function findConventionViolations(
    targetRoot,
    config,
    {
        today = new Date().toISOString().slice(0, 10),
        checks = CONVENTION_CHECKS,
        warnings = [],
        isAlignmentReport = false,
    } = {},
) {
    const hasConventions =
        typeof config.conventions === 'object' && config.conventions !== null;

    if (!hasConventions && config.app !== true) {
        return [];
    }

    const divergences = config.conventions?.divergences ?? {};
    const repo = {
        ...readRepo(targetRoot, config),
        today,
        isAlignmentReport,
        isPublicSite: config.conventions?.site === true,
        supplyChainFixturePaths: Array.isArray(config.supplyChainFixturePaths)
            ? config.supplyChainFixturePaths
            : [],
    };
    const adoptedIds = new Set(config.conventions?.adopted ?? []);
    const isStagedOnly = (id) =>
        STAGED_CONVENTION_IDS.has(id) &&
        !isAlignmentReport &&
        !adoptedIds.has(id) &&
        today < STAGED_CONVENTIONS_ENFORCED_FROM;
    /** @type {string[]} */
    const errors = findDivergenceErrors(divergences, today).map(
        (error) => `conventions: ${error}`,
    );

    for (const id of adoptedIds) {
        if (!STAGED_CONVENTION_IDS.has(id)) {
            errors.push(
                `conventions: adopted lists ${id}, which is not a staged convention (${[...STAGED_CONVENTION_IDS].join(', ')}).`,
            );
        }
    }

    for (const check of checks) {
        if (
            !check.appliesTo.includes(repo.kind) ||
            (!hasConventions && !PRODUCT_UI_CONVENTION_IDS.has(check.id))
        ) {
            continue;
        }

        const checkErrors = check.run(repo);
        const hasDivergence = Object.hasOwn(divergences, check.id);

        if (hasDivergence && checkErrors.length === 0) {
            errors.push(
                `conventions: ${check.id} (${check.title}) passes; remove its divergence.`,
            );
        }

        if (!hasDivergence) {
            (isStagedOnly(check.id) ? warnings : errors).push(
                ...checkErrors.map(
                    (error) =>
                        `conventions ${check.id} (${check.title}): ${error}`,
                ),
            );
        }
    }

    return errors;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const targetFlag = process.argv.indexOf('--target');
    const targetRoot = path.resolve(
        targetFlag === -1 ? process.cwd() : process.argv[targetFlag + 1],
    );
    const config = JSON.parse(
        fs.readFileSync(path.join(targetRoot, 'qiick-standards.json'), 'utf8'),
    );
    // --all runs every check as if the repo had adopted them: the alignment report.
    const isAlignmentReport = process.argv.includes('--all');
    /** @type {string[]} */
    const warnings = [];
    const errors = findConventionViolations(
        targetRoot,
        process.argv.includes('--all')
            ? {
                  ...config,
                  // A package that has not set `package: true` yet is any repo that is not an app.
                  package: config.package ?? config.app !== true,
                  conventions: config.conventions ?? {},
              }
            : config,
        { warnings, isAlignmentReport },
    );

    for (const warning of warnings) {
        console.warn(`warning: ${warning}`);
    }

    if (errors.length > 0) {
        console.error(`check-conventions:\n\n${errors.join('\n')}`);
        process.exit(1);
    }

    console.log('check-conventions: ok');
}
