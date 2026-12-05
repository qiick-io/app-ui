import fs from 'node:fs';
import path from 'node:path';

const GROUPS = {
    account: ['Profile', 'Security', 'Sessions', 'Connected apps', 'API keys'],
    instance: [
        'General',
        'Localization',
        'Authentication & Security',
        'Appearance',
        'Sidebar',
        'Performance',
        'Integrations',
    ],
    access: ['Roles', 'Permissions', 'Jobs', 'System', 'API keys', 'MCP'],
    ai: [],
    domain: [],
};
const REQUIRED_PAGES = {
    account: ['profile', 'security'],
    instance: [
        'general',
        'localization',
        'authentication-security',
        'appearance',
    ],
};
const API_KEY_ITEMS = [
    'api-key-form',
    'api-key-scope-picker',
    'api-key-secret-dialog',
    'api-key-list-row',
    'api-key-scopes',
    'date-picker',
];
const UI_DIVERGENCES = [
    'settings-navigation',
    'api-keys-flow',
    'api-key-domain-location',
    'api-key-rotation',
    'api-key-scope-model',
];
const API_KEY_COMPONENTS = {
    ApiKeyForm: 'api-key-form',
    ApiKeySecretDialog: 'api-key-secret-dialog',
    ApiKeyRevokeDialog: 'api-key-list-row',
    useApiKeyColumns: 'api-key-list-row',
};

/** Build stable ids from the canonical English labels. */
function entryId(label) {
    return label.toLowerCase().replace(' & ', ' ').replaceAll(' ', '-');
}

const labelsById = new Map(
    Object.values(GROUPS)
        .flat()
        .map((label) => [entryId(label), label]),
);

/** Check all entries before authorization filters out individual links. */
function checkNavigation(navigation, errors) {
    if (!Array.isArray(navigation?.groups)) {
        errors.push('settings-navigation.json needs an ordered groups array.');

        return;
    }

    const order = Object.keys(GROUPS);
    const groupIds = navigation.groups.map((group) => group?.id);
    const itemGroups = new Map();

    if (
        groupIds.join(',') !==
        order.filter((groupId) => groupIds.includes(groupId)).join(',')
    ) {
        errors.push(
            'Settings group order is Account, Instance, Access, AI, then at most one domain group.',
        );
    }

    for (const [groupId, requiredPages] of Object.entries(REQUIRED_PAGES)) {
        const items = navigation.groups.find(
            (group) => group?.id === groupId,
        )?.items;

        for (const itemId of requiredPages) {
            if (
                !Array.isArray(items) ||
                !items.some((item) => item?.id === itemId)
            ) {
                errors.push(
                    `Settings ${groupId} needs ${labelsById.get(itemId)}.`,
                );
            }
        }
    }

    for (const group of navigation.groups) {
        if (!group || !order.includes(group.id)) {
            continue;
        }

        const label =
            group.id === 'ai'
                ? 'AI'
                : group.id[0].toUpperCase() + group.id.slice(1);

        if (
            group.id === 'domain'
                ? typeof group.label !== 'string' ||
                  group.label.trim() === '' ||
                  /^(account|instance|project|access|ai)$/i.test(
                      group.label.trim(),
                  )
                : group.label !== label
        ) {
            errors.push(
                group.id === 'domain'
                    ? 'The domain group needs a product-specific label.'
                    : `Settings group "${group.id}" must be labelled "${label}".`,
            );
        }

        if (!Array.isArray(group.items) || group.items.length === 0) {
            errors.push(
                `Settings group "${group.id}" needs at least one item.`,
            );

            continue;
        }

        const sharedOrder = GROUPS[group.id].map(entryId);
        let lastIndex = -1;

        for (const item of group.items) {
            if (
                !item ||
                typeof item.id !== 'string' ||
                !/^[a-z][a-z0-9-]*$/.test(item.id) ||
                typeof item.label !== 'string' ||
                item.label.trim() === ''
            ) {
                errors.push(
                    `Every item in "${group.id}" needs a kebab-case id and a label.`,
                );

                continue;
            }

            if (itemGroups.has(item.id)) {
                errors.push(
                    `Settings item "${item.id}" appears more than once.`,
                );
            }

            itemGroups.set(item.id, group.id);
            const canonicalLabel = labelsById.get(item.id);
            const sharedItemWithLabel = labelsById.get(
                entryId(item.label.trim()),
            );

            if (
                item.id === 'webhooks' ||
                /^webhooks$/i.test(item.label.trim())
            ) {
                if (item.id !== 'webhooks' || item.label !== 'Webhooks') {
                    errors.push(
                        'Use the canonical id "webhooks" and label "Webhooks".',
                    );
                }

                if (group.id !== 'instance' && group.id !== 'domain') {
                    errors.push(
                        'Webhooks belongs in Instance or its owning product domain.',
                    );
                }
            }

            if (
                item.id === 'report-a-bug' ||
                /^report a bug$/i.test(item.label.trim())
            ) {
                errors.push(
                    'Within Settings, Report a Bug belongs in the footer.',
                );
            } else if (
                item.id === 'browser-sessions' ||
                /^browser sessions$/i.test(item.label.trim())
            ) {
                errors.push('Use Sessions for the browser sessions page.');
            } else if (
                item.id === 'personal-theme' ||
                /^personal theme$/i.test(item.label.trim())
            ) {
                errors.push(
                    'Put the personal theme control inside Account → Profile.',
                );
            } else if (canonicalLabel && item.label !== canonicalLabel) {
                errors.push(
                    `Settings item "${item.id}" must be labelled "${canonicalLabel}".`,
                );
            } else if (
                sharedItemWithLabel &&
                !canonicalLabel &&
                !(
                    group.id === 'ai' &&
                    item.id === 'ai-general' &&
                    item.label === 'General'
                )
            ) {
                errors.push(
                    `Use the canonical id "${entryId(sharedItemWithLabel)}" for "${item.label}".`,
                );
            }

            const index = sharedOrder.indexOf(item.id);
            const isDomainKey = group.id === 'domain' && item.id === 'api-keys';

            if (canonicalLabel && index < 0 && !isDomainKey) {
                errors.push(
                    `${canonicalLabel} does not belong in the ${group.label} group.`,
                );
            }

            if (index >= 0 && index < lastIndex) {
                errors.push(
                    `Settings ${group.label} order is ${GROUPS[group.id].join(', ')}, then product pages.`,
                );
            }

            lastIndex =
                index < 0 ? sharedOrder.length : Math.max(lastIndex, index);
        }
    }

    if (
        navigation.footer?.id !== 'report-a-bug' ||
        navigation.footer?.label !== 'Report a Bug'
    ) {
        errors.push('Settings must end with the "Report a Bug" footer.');
    }

    const location = navigation.apiKeyLocation;
    const displayedLocation = itemGroups.get('api-keys');

    if (
        location === undefined || location === 'admin'
            ? displayedLocation !== undefined
            : !['account', 'access', 'domain'].includes(location) ||
              displayedLocation !== location
    ) {
        errors.push(
            'Set apiKeyLocation to the one API keys group (account, access or domain), or admin for an Admin-only page.',
        );
    }
}

/** Recognize the direct named import used by the shared composition examples. */
function hasImport(source, binding, moduleName) {
    return new RegExp(
        `\\bimport\\s*\\{[^}]*\\b${binding}\\b\\s*(?=[,}])[^}]*\\}\\s*from\\s*['"]${moduleName}['"]`,
    ).test(source);
}

/** Scope each exception to a failing check, with a recorded decision and review date. */
function recordCheck(name, findings, divergences, errors) {
    const divergence = divergences[name];

    if (divergence === undefined) {
        errors.push(...findings);

        return;
    }

    if (findings.length === 0) {
        errors.push(`Remove stale divergence "${name}".`);
    }

    if (divergenceError(name, divergence)) {
        errors.push(...findings);
    }
}

/** Verify review dates are actual calendar dates and the decision is traceable. */
function divergenceError(name, divergence) {
    if (
        !['reason', 'decision', 'review_by'].every(
            (key) =>
                typeof divergence?.[key] === 'string' &&
                divergence[key].trim() !== '',
        )
    ) {
        return `Divergence "${name}" needs reason, decision, and a valid review_by date (YYYY-MM-DD).`;
    }

    const reviewDate = new Date(divergence.review_by);

    if (
        !Number.isFinite(reviewDate.getTime()) ||
        reviewDate.toISOString().slice(0, 10) !== divergence.review_by
    ) {
        return `Divergence "${name}" needs a valid review_by date (YYYY-MM-DD).`;
    }

    if (divergence.review_by < new Date().toISOString().slice(0, 10)) {
        return `Divergence "${name}" expired on ${divergence.review_by}. Re-review or remove it.`;
    }

    return null;
}

/**
 * Check the manifest rendered by the settings layout and the actual API key composition.
 * Defaults cover the fleet's Inertia layout and page paths. Products with split UI
 * files list the actual composition files in qiick-standards.json.
 */
export function checkSettingsUi({
    appRoot,
    aliasRoot,
    standards,
    installedItems,
}) {
    const config = standards.settingsUi ?? {};
    const divergences = config.divergences ?? {};
    const errors = [];
    const layout =
        config.layout ?? path.join(aliasRoot, 'layouts/settings/layout.tsx');

    if (
        typeof config !== 'object' ||
        Array.isArray(config) ||
        !isSourcePath(layout) ||
        typeof divergences !== 'object' ||
        Array.isArray(divergences)
    ) {
        return [
            'settingsUi needs a relative layout TSX path and a divergences object.',
        ];
    }

    for (const [name, divergence] of Object.entries(divergences)) {
        const error = UI_DIVERGENCES.includes(name)
            ? divergenceError(name, divergence)
            : `Unknown settingsUi divergence "${name}".`;

        if (error) {
            errors.push(error);
        }
    }

    const absoluteLayout = path.resolve(appRoot, layout);
    const manifestPath = path.join(
        path.dirname(absoluteLayout),
        'settings-navigation.json',
    );
    const routePages = ['settings', 'admin'].flatMap((area) =>
        ['api-keys.tsx', 'api-keys/index.tsx'].map((route) =>
            path.join(aliasRoot, 'pages', area, route),
        ),
    );
    const existingPages = routePages.filter((file) =>
        fs.existsSync(path.join(appRoot, file)),
    );
    const hasLayout = fs.existsSync(absoluteLayout);

    if (
        standards.settingsUi === undefined &&
        !hasLayout &&
        existingPages.length === 0
    ) {
        return errors;
    }

    let navigation;
    const navigationErrors = [];

    if (
        hasLayout ||
        standards.settingsUi !== undefined ||
        existingPages.length > 0
    ) {
        if (!installedItems.has('settings-navigation')) {
            navigationErrors.push(
                'The settings layout requires the installed @qiick/settings-navigation item.',
            );
        }

        if (fs.existsSync(manifestPath)) {
            try {
                navigation = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
                checkNavigation(navigation, navigationErrors);
            } catch (error) {
                navigationErrors.push(
                    `Could not read settings-navigation.json: ${error.message}`,
                );
            }
        } else {
            navigationErrors.push(
                `${layout} needs a sibling settings-navigation.json.`,
            );
        }

        const source = hasLayout ? readSource(absoluteLayout) : '';
        const manifestImport = source.match(
            /\bimport\s+([\w$]+)\s+from\s+['"]\.\/settings-navigation\.json['"]/,
        );
        const binding = manifestImport?.[1];

        if (
            !hasImport(
                source,
                'SettingsNavigation',
                '@/components/settings-navigation',
            ) ||
            !binding ||
            !new RegExp(
                `<SettingsNavigation\\b[^>]*\\bnavigation=\\{\\s*${binding.replaceAll('$', '\\$')}\\s*\\}`,
                's',
            ).test(source)
        ) {
            navigationErrors.push(
                `${layout} must render the imported settings-navigation.json with @qiick/settings-navigation.`,
            );
        }
    }

    const location = navigation?.apiKeyLocation;
    const hasDomainDivergence = Object.hasOwn(
        divergences,
        'api-key-domain-location',
    );

    if (location === 'domain' && !hasDomainDivergence) {
        errors.push(
            'Domain API keys need an api-key-domain-location divergence under settingsUi.divergences.',
        );
    } else if (location !== 'domain' && hasDomainDivergence) {
        errors.push('Remove the stale api-key-domain-location divergence.');
    }

    const configuredFiles = config.apiKeys;
    const apiKeyErrors = [];
    const hasApiKeys =
        location !== undefined ||
        existingPages.length > 0 ||
        configuredFiles !== undefined;

    if (hasApiKeys) {
        if (location === undefined) {
            navigationErrors.push(
                'Declare apiKeyLocation in the settings-navigation.json for the API keys screen.',
            );
        }

        const configuredPage = location === 'admin' ? 'admin' : 'settings';
        const expectedPages = routePages.filter((file) =>
            file.startsWith(
                `${path.join(aliasRoot, 'pages', configuredPage)}${path.sep}`,
            ),
        );
        const screenFiles = configuredFiles ?? existingPages;

        if (
            existingPages.length !== 1 ||
            !expectedPages.includes(existingPages[0])
        ) {
            apiKeyErrors.push(
                `The API key page must appear only under ${configuredPage}, matching apiKeyLocation.`,
            );
        }

        if (!Array.isArray(screenFiles) || screenFiles.length === 0) {
            apiKeyErrors.push(
                'List the API key page and any split components in settingsUi.apiKeys.',
            );
        } else {
            const sources = apiKeySources(
                screenFiles,
                existingPages[0],
                appRoot,
                aliasRoot,
                apiKeyErrors,
            );

            for (const [binding, item] of Object.entries(API_KEY_COMPONENTS)) {
                const usage =
                    binding === 'useApiKeyColumns'
                        ? /\buseApiKeyColumns\s*(?:<[^>]+>)?\s*\(/
                        : new RegExp(`<${binding}(?=\\s|/|>)`);

                if (
                    !sources.some(
                        (source) =>
                            hasImport(
                                source,
                                binding,
                                `@/components/api-keys/${item}`,
                            ) && usage.test(source),
                    )
                ) {
                    apiKeyErrors.push(
                        `The API key screen must use ${binding} from @qiick/${item}.`,
                    );
                }
            }
        }

        for (const item of API_KEY_ITEMS) {
            if (!installedItems.has(item)) {
                apiKeyErrors.push(
                    `The API key screen requires the installed @qiick/${item} item.`,
                );
            }
        }
    }

    recordCheck('settings-navigation', navigationErrors, divergences, errors);
    recordCheck('api-keys-flow', apiKeyErrors, divergences, errors);

    return errors;
}

/** Source paths name app-owned TSX files and stay under the root checked by CI. */
function isSourcePath(file) {
    return (
        typeof file === 'string' &&
        !path.isAbsolute(file) &&
        !file.split(path.sep).includes('..') &&
        file.endsWith('.tsx')
    );
}

/** Include only composition files imported by the route or another listed component. */
function apiKeySources(files, routePage, appRoot, aliasRoot, errors) {
    const sources = new Map();

    for (const file of files) {
        if (!isSourcePath(file) || !fs.existsSync(path.join(appRoot, file))) {
            errors.push(`API key source file is missing or invalid: ${file}.`);
        } else {
            sources.set(
                path.normalize(file),
                readSource(path.join(appRoot, file)),
            );
        }
    }

    if (!sources.has(routePage)) {
        errors.push('settingsUi.apiKeys must include the API key route page.');

        return [];
    }

    const reachable = new Set([routePage]);

    for (const file of reachable) {
        for (const [, moduleName] of sources
            .get(file)
            .matchAll(
                /\bimport\s+(?!type\s)[^'";]*?\bfrom\s*['"]([^'"]+)['"]/g,
            )) {
            const localPath = moduleName.startsWith('@/')
                ? path.join(aliasRoot, moduleName.slice(2))
                : moduleName.startsWith('.')
                  ? path.join(path.dirname(file), moduleName)
                  : '';
            const importedFile = [
                localPath,
                `${localPath}.tsx`,
                path.join(localPath, 'index.tsx'),
            ].find((candidate) => sources.has(candidate));

            if (importedFile) {
                reachable.add(importedFile);
            }
        }
    }

    for (const file of sources.keys()) {
        if (!reachable.has(file)) {
            errors.push(
                `The API key route page does not import ${file} through the listed source files.`,
            );
        }
    }

    return Array.from(reachable, (file) => sources.get(file));
}

/** Comments are never evidence that a flow uses a component. */
function readSource(file) {
    return fs
        .readFileSync(file, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '');
}
