import fs from 'node:fs';
import path from 'node:path';

const BASELINE = JSON.parse(
    fs.readFileSync(
        new URL('../dependency-baseline.json', import.meta.url),
        'utf8',
    ),
);
const MANIFEST_SECTIONS = {
    composer: ['require', 'require-dev'],
    npm: [
        'dependencies',
        'devDependencies',
        'optionalDependencies',
        'peerDependencies',
    ],
};

function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function formatFinding(file, dependency, expected, actual) {
    return `${file} [${dependency}] expected ${expected} | actual ${actual}`.replace(
        /[\r\n]/g,
        ' ',
    );
}

function readJson(root, file, findings) {
    try {
        const document = JSON.parse(
            fs.readFileSync(path.join(root, file), 'utf8'),
        );

        if (isRecord(document)) {
            return document;
        }

        findings.push(
            formatFinding(file, 'root', 'a JSON object', 'another JSON type'),
        );
    } catch (error) {
        findings.push(
            formatFinding(
                file,
                'root',
                'a readable JSON object',
                error.code === 'ENOENT'
                    ? 'missing'
                    : 'unreadable or invalid JSON',
            ),
        );
    }

    return null;
}

function declarations(document, sections, dependency) {
    return sections
        .filter((section) => Object.hasOwn(document[section] ?? {}, dependency))
        .map((section) => ({ section, range: document[section][dependency] }));
}

function describeDeclarations(entries) {
    return (
        entries
            .map(({ section, range }) => `${section} ${JSON.stringify(range)}`)
            .join(', ') || 'missing'
    );
}

function declaredNames(document, sections) {
    return new Set(
        sections.flatMap((section) => Object.keys(document[section] ?? {})),
    );
}

/** Composer tags may have a v prefix and a four-part version. Exclude branch and prerelease versions. */
function stableVersion(version) {
    const match = /^(?:v)?(\d+)\.(\d+)\.(\d+)(?:\.(\d+))?(?:\+[\w.-]+)?$/.exec(
        version,
    );

    return match?.slice(1).map((part) => Number(part ?? 0));
}

/**
 * Compare the numeric stable lock version against the policy floor and caret line.
 * Manifest strings are the canonical declarations in the pack. Composer and npm
 * validate their full range syntax through the existing install and matrix jobs.
 */
function matchesLock(version, rule) {
    if (rule.aliasTarget || /^\d/.test(rule.range ?? '')) {
        return version === rule.initialLock;
    }

    const actual = stableVersion(version);

    if (!actual) {
        return false;
    }

    const floor = stableVersion(rule.lockMinimum ?? rule.initialLock);

    if (!floor) {
        return true;
    }

    const firstDifference = actual.findIndex(
        (part, index) => part !== floor[index],
    );
    // A caret on a 0.x declaration stays on that minor line.
    const lineLength = rule.range.startsWith('^0.0.')
        ? 3
        : floor[0] === 0
          ? 2
          : 1;

    return (
        firstDifference === -1 ||
        (firstDifference >= lineLength &&
            actual[firstDifference] > floor[firstDifference])
    );
}

function describeLockRule(rule) {
    if (rule.aliasTarget) {
        return `${rule.aliasTarget}@${rule.initialLock}`;
    }

    if (/^\d/.test(rule.range ?? '')) {
        return rule.initialLock;
    }

    const minimum = rule.lockMinimum ?? rule.initialLock;

    return minimum
        ? `stable >=${minimum} on the ${rule.range} line (first target ${rule.initialLock})`
        : 'a stable tagged version';
}

function describeResolution(entry) {
    if (!entry) {
        return 'missing';
    }

    const reference = entry.source?.reference ?? entry.dist?.reference;
    const name = entry.name ? `${entry.name}@` : '';

    return `${name}${entry.version ?? 'missing version'}${reference ? ` #${reference}` : ''}`;
}

/** A dev requirement may also be installed in production through another package. */
function composerLockEntries(lock) {
    const byName = (entries) =>
        new Map(
            (Array.isArray(entries) ? entries : []).map((entry) => [
                entry?.name,
                entry,
            ]),
        );

    return {
        production: byName(lock?.packages),
        development: byName(lock?.['packages-dev']),
    };
}

function checkDependencies({
    ecosystem,
    manifest,
    lock,
    rules,
    repository,
    exceptions,
    findings,
}) {
    const sections = MANIFEST_SECTIONS[ecosystem];
    const names = declaredNames(manifest, sections);
    const composerEntries =
        ecosystem === 'composer' ? composerLockEntries(lock) : null;
    const manifestFile =
        ecosystem === 'composer' ? 'composer.json' : 'package.json';
    const lockFile =
        ecosystem === 'composer' ? 'composer.lock' : 'package-lock.json';
    const exactNames = Object.keys(rules).filter(
        (name) => !name.endsWith('/*'),
    );
    const prefixes = Object.keys(rules).filter((name) => name.endsWith('/*'));

    for (const dependency of new Set([...exactNames, ...names])) {
        const selectedRule = Object.hasOwn(rules, dependency)
            ? rules[dependency]
            : rules[
                  prefixes.find((prefix) =>
                      dependency.startsWith(prefix.slice(0, -1)),
                  )
              ];

        const exception = exceptions.get(`${ecosystem}:${dependency}`);

        if (!selectedRule || (exception && !exception.convention)) {
            continue;
        }

        const rule = {
            ...selectedRule,
            ...selectedRule.repositories?.[repository],
        };
        const actualDeclarations = declarations(manifest, sections, dependency);

        if (rule.capability && actualDeclarations.length === 0) {
            continue;
        }

        const production = composerEntries?.production.get(dependency);
        const development = composerEntries?.development.get(dependency);
        const entry =
            ecosystem === 'composer'
                ? (production ?? development)
                : lock?.packages?.[`node_modules/${dependency}`];
        const hasLockRequirement = lock !== null && dependency !== 'php';
        const entrySection =
            ecosystem === 'composer' && entry
                ? production
                    ? 'packages '
                    : 'packages-dev '
                : '';
        const actualLock = `${entrySection}${describeResolution(entry)}`;
        const actualRange = actualDeclarations[0]?.range;
        const hasExpectedRange = rule.range
            ? actualRange === rule.range
            : typeof actualRange === 'string' &&
              /^\^?v?\d+(?:\.\d+){1,2}$/.test(actualRange);

        if (
            actualDeclarations.length !== 1 ||
            actualDeclarations[0].section !== rule.section ||
            !hasExpectedRange
        ) {
            const hasPlannedAdoption =
                actualDeclarations.length === 0 &&
                Boolean(rule.convention) &&
                exception?.convention === rule.convention;
            const convention = rule.convention ? ` (${rule.convention})` : '';
            const actual = hasPlannedAdoption
                ? `planned adoption until ${exception.review_by}. ${exception.reason} ${exception.decision}`
                : `${describeDeclarations(actualDeclarations)}${hasLockRequirement ? ` (lock ${actualLock})` : ''}`;

            findings.push(
                formatFinding(
                    manifestFile,
                    dependency,
                    `${rule.section} ${rule.range ?? 'a stable tag or caret range'}${convention}`,
                    actual,
                ),
            );
        }

        if (
            rule.aliasTarget &&
            manifest.overrides?.[dependency] !== rule.range
        ) {
            findings.push(
                formatFinding(
                    manifestFile,
                    dependency,
                    `overrides ${rule.range}`,
                    `overrides ${manifest.overrides?.[dependency] ?? 'missing'} (lock ${actualLock})`,
                ),
            );
        }

        if (!hasLockRequirement || actualDeclarations.length === 0) {
            continue;
        }

        if (
            !matchesLock(entry?.version, rule) ||
            (rule.aliasTarget && entry?.name !== rule.aliasTarget) ||
            (ecosystem === 'composer' &&
                rule.section === 'require' &&
                !production)
        ) {
            findings.push(
                formatFinding(
                    lockFile,
                    dependency,
                    `${ecosystem === 'composer' && rule.section === 'require' ? 'packages ' : ''}${describeLockRule(rule)}`,
                    `${actualLock} (manifest ${describeDeclarations(actualDeclarations)})`,
                ),
            );
        }
    }
}

/** npm carries the direct declarations under packages[""], including optional native entries. */
function checkNpmRoot(manifest, lock, findings) {
    const root = lock.packages?.[''];

    if (!isRecord(root)) {
        findings.push(
            formatFinding(
                'package-lock.json',
                'root',
                'packages[""] metadata',
                'missing',
            ),
        );

        return;
    }

    const sections = MANIFEST_SECTIONS.npm;

    for (const dependency of new Set([
        ...declaredNames(manifest, sections),
        ...declaredNames(root, sections),
    ])) {
        const expected = describeDeclarations(
            declarations(manifest, sections, dependency),
        );
        const actual = describeDeclarations(
            declarations(root, sections, dependency),
        );

        if (expected !== actual) {
            findings.push(
                formatFinding(
                    'package-lock.json',
                    dependency,
                    `root ${expected} from package.json`,
                    `root ${actual} (lock ${describeResolution(lock.packages[`node_modules/${dependency}`])})`,
                ),
            );
        }
    }

    if (manifest.engines?.node !== root.engines?.node) {
        findings.push(
            formatFinding(
                'package-lock.json',
                'node',
                `root engines.node ${manifest.engines?.node ?? 'missing'} from package.json`,
                `root engines.node ${root.engines?.node ?? 'missing'}`,
            ),
        );
    }
}

function checkNode(root, manifest, rule, findings) {
    let version;

    try {
        version = fs.readFileSync(path.join(root, '.nvmrc'), 'utf8').trim();
    } catch (error) {
        version = error.code === 'ENOENT' ? 'missing' : 'unreadable';
    }

    if (version !== rule.versionFile) {
        findings.push(
            formatFinding('.nvmrc', 'node', rule.versionFile, version),
        );
    }

    if (manifest.engines?.node !== rule.range) {
        findings.push(
            formatFinding(
                'package.json',
                'node',
                `engines.node ${rule.range}`,
                `engines.node ${manifest.engines?.node ?? 'missing'}`,
            ),
        );
    }
}

/** Keep dated decisions so the report can explain a planned adoption that is still in progress. */
function activeExceptions(config, repository, today, findings) {
    const local = Object.entries(
        config.dependencyBaseline?.divergences ?? {},
    ).map(([dependency, decision]) => ({
        ...decision,
        dependencies: [dependency],
        file: 'qiick-standards.json',
    }));
    const inherited = (BASELINE.exceptions[repository] ?? []).map(
        (decision) => ({
            ...decision,
            file: 'standards/dependency-baseline.json',
        }),
    );
    const active = new Map();

    for (const decision of [...inherited, ...local]) {
        const hasMetadata = ['reason', 'decision', 'review_by'].every(
            (field) =>
                typeof decision[field] === 'string' &&
                decision[field].trim() !== '',
        );
        const review = new Date(`${decision.review_by}T00:00:00Z`);
        const hasValidDate =
            !Number.isNaN(review.getTime()) &&
            review.toISOString().slice(0, 10) === decision.review_by;

        for (const dependency of decision.dependencies) {
            if (!hasMetadata || !hasValidDate || decision.review_by < today) {
                findings.push(
                    formatFinding(
                        decision.file,
                        dependency,
                        `reason, decision and a valid review_by on or after ${today}`,
                        `review_by ${decision.review_by ?? 'missing'}${hasMetadata ? '' : ' (incomplete exception)'}`,
                    ),
                );
            } else {
                active.set(dependency, decision);
            }
        }
    }

    return active;
}

/**
 * Read only the pinned baseline and the target's root files. This is a rollout
 * report and never adds errors to the existing standards or conventions gate.
 */
export function reportDependencyBaseline(
    root,
    config,
    { today = new Date().toISOString().slice(0, 10) } = {},
) {
    const isPackage = config.package === true;

    if (!isPackage && config.app !== true) {
        return [];
    }

    const profile = BASELINE.profiles[isPackage ? 'package' : 'app'];
    const findings = [];
    const composer = readJson(root, 'composer.json', findings);
    const repository = composer?.name;
    const exceptions = activeExceptions(config, repository, today, findings);
    const composerLock = isPackage
        ? null
        : readJson(root, 'composer.lock', findings);

    if (composer) {
        checkDependencies({
            ecosystem: 'composer',
            manifest: composer,
            lock: composerLock,
            rules: profile.composer,
            repository,
            exceptions,
            findings,
        });

        if ((composer['minimum-stability'] ?? 'stable') !== 'stable') {
            findings.push(
                formatFinding(
                    'composer.json',
                    'minimum-stability',
                    'stable',
                    composer['minimum-stability'],
                ),
            );
        }
    }

    if (isPackage) {
        if (fs.existsSync(path.join(root, 'composer.lock'))) {
            findings.push(
                formatFinding(
                    'composer.lock',
                    'root',
                    'no committed package lock (the consumer resolves it)',
                    'present',
                ),
            );
        }
    } else {
        const npm = readJson(root, 'package.json', findings);
        const npmLock = readJson(root, 'package-lock.json', findings);

        if (npm) {
            checkDependencies({
                ecosystem: 'npm',
                manifest: npm,
                lock: npmLock,
                rules: profile.npm,
                repository,
                exceptions,
                findings,
            });

            if (!exceptions.has('node')) {
                checkNode(root, npm, profile.node, findings);
            }

            if (npmLock) {
                checkNpmRoot(npm, npmLock, findings);
            }
        }
    }

    return findings.map(
        (finding) => `dependency baseline [${BASELINE.mode}]: ${finding}`,
    );
}
