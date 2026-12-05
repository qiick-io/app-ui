import fs from 'node:fs';
import path from 'node:path';

/** Canonical fleet settings map: same groups, labels, order and Lucide icons. */
const GROUPS = {
    account: [
        ['Profile', 'User'],
        ['Security', 'Shield'],
        ['Sessions', 'History'],
        ['Connected apps', 'AppWindow'],
        ['API keys', 'KeyRound'],
    ],
    instance: [
        ['General', 'Info'],
        ['Localization', 'Globe'],
        ['Authentication & Security', 'LockKeyhole'],
        ['Mail', 'Mail'],
        ['Appearance', 'Palette'],
        ['Sidebar', 'PanelLeft'],
        ['Performance', 'Gauge'],
        ['Integrations', 'Plug'],
    ],
    access: [
        ['Roles', 'Users'],
        ['Permissions', 'ShieldCheck'],
    ],
    system: [
        ['Jobs', 'ListTodo'],
        ['System', 'Server'],
    ],
    ai: [
        ['Models', 'Bot'],
        ['Tools', 'Wrench'],
    ],
    domain: [],
};
/** Standard pages every product ships (empty state allowed; not absentPages). */
const REQUIRED_PAGES = {
    account: ['profile', 'security', 'sessions', 'connected-apps', 'api-keys'],
    instance: [
        'general',
        'localization',
        'authentication-security',
        'mail',
        'appearance',
        'sidebar',
        'performance',
        'integrations',
    ],
    access: ['roles', 'permissions'],
    system: ['jobs', 'system'],
};
/** Only AI → Tools may be documented absent when the product has no tools UI. */
const ABSENT_ALLOWED = new Set(['tools']);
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
    'api-key-rotation',
    'api-key-scope-model',
];
const VOID_DIVERGENCES = [
    'api-key-domain-location',
    'api-key-admin-location',
    'api-keys-under-access',
];
const API_KEY_COMPONENTS = {
    ApiKeyForm: 'api-key-form',
    ApiKeySecretDialog: 'api-key-secret-dialog',
    ApiKeyRevokeDialog: 'api-key-list-row',
    useApiKeyColumns: 'api-key-list-row',
};
const GROUP_ORDER = Object.keys(GROUPS);
const FOOTER = { id: 'report-a-bug', label: 'Report a Bug', icon: 'Bug' };

/** Build stable ids from the canonical English labels. */
function entryId(label) {
    return label.toLowerCase().replace(' & ', ' ').replaceAll(' ', '-');
}

const pagesById = new Map(
    Object.entries(GROUPS).flatMap(([groupId, pages]) =>
        pages.map(([label, icon]) => [
            entryId(label),
            { groupId, label, icon },
        ]),
    ),
);

const standardPageIds = [...pagesById.keys()].filter(
    (id) => pagesById.get(id).groupId !== 'domain',
);

/** Check all entries before authorization filters out individual links. */
function checkNavigation(navigation, absentPages, errors) {
    if (!Array.isArray(navigation?.groups)) {
        errors.push('settings-navigation.json needs an ordered groups array.');

        return;
    }

    const groupIds = navigation.groups.map((group) => group?.id);
    const itemGroups = new Map();
    const presentIds = new Set();
    const labelsSeen = new Map();

    if (
        groupIds.join(',') !==
        GROUP_ORDER.filter((groupId) => groupIds.includes(groupId)).join(',')
    ) {
        errors.push(
            'Settings group order is Account, Instance, Access, System, AI, then at most one domain group.',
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
                    `Settings ${groupId} needs ${pagesById.get(itemId).label}.`,
                );
            }
        }
    }

    for (const group of navigation.groups) {
        if (!group || !GROUP_ORDER.includes(group.id)) {
            continue;
        }

        const label =
            group.id === 'ai'
                ? 'AI'
                : group.id === 'domain'
                  ? group.label
                  : group.id[0].toUpperCase() + group.id.slice(1);

        if (
            group.id === 'domain'
                ? typeof group.label !== 'string' ||
                  group.label.trim() === '' ||
                  /^(account|instance|project|access|system|ai)$/i.test(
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

        const sharedOrder = GROUPS[group.id].map(([pageLabel]) =>
            entryId(pageLabel),
        );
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
            presentIds.add(item.id);

            const itemLabel = item.label.trim();
            const labelKey = itemLabel.toLowerCase();
            const previousId = labelsSeen.get(labelKey);

            if (previousId !== undefined && previousId !== item.id) {
                errors.push(
                    `Settings item labels must be unique; "${itemLabel}" is used more than once.`,
                );
            }

            labelsSeen.set(labelKey, item.id);

            const canonical = pagesById.get(item.id);
            const sharedItemWithLabel = [...pagesById.entries()].find(
                ([, page]) => page.label === itemLabel,
            )?.[0];

            if (
                item.id === 'ai-general' ||
                (group.id === 'ai' &&
                    item.id === 'general' &&
                    /^general$/i.test(itemLabel))
            ) {
                errors.push(
                    'Use Models (id "models") for the AI providers page; Instance keeps General.',
                );
            } else if (
                item.id === 'webhooks' ||
                /^webhooks$/i.test(itemLabel) ||
                item.id === 'mcp' ||
                /^mcp$/i.test(itemLabel) ||
                item.id === 'mcp-oauth-clients' ||
                /^mcp oauth/i.test(itemLabel)
            ) {
                errors.push(
                    'Webhooks and the MCP server switch belong on Instance → Integrations; admin OAuth/MCP client registries are a tab on Account → Connected apps, never separate nav items.',
                );
            } else if (
                item.id === 'report-a-bug' ||
                /^report a bug$/i.test(itemLabel)
            ) {
                errors.push(
                    'Within Settings, Report a Bug belongs in the footer.',
                );
            } else if (
                item.id === 'browser-sessions' ||
                /^browser sessions$/i.test(itemLabel)
            ) {
                errors.push('Use Sessions for the browser sessions page.');
            } else if (
                item.id === 'personal-theme' ||
                /^personal theme$/i.test(itemLabel)
            ) {
                errors.push(
                    'Put the personal theme control inside Account → Profile.',
                );
            } else if (canonical && item.label !== canonical.label) {
                errors.push(
                    `Settings item "${item.id}" must be labelled "${canonical.label}".`,
                );
            } else if (sharedItemWithLabel && !canonical) {
                errors.push(
                    `Use the canonical id "${sharedItemWithLabel}" for "${itemLabel}".`,
                );
            } else if (!canonical && group.id !== 'domain') {
                errors.push(
                    `Settings item "${item.id}" is not a fleet page; put product-specific pages only in the domain group.`,
                );
            }

            if (canonical && item.icon !== canonical.icon) {
                errors.push(
                    `Settings item "${item.id}" must use the Lucide icon "${canonical.icon}".`,
                );
            } else if (!canonical && typeof item.icon !== 'string') {
                errors.push(
                    `Every settings item needs a Lucide icon name in "icon".`,
                );
            }

            const index = sharedOrder.indexOf(item.id);

            if (canonical && index < 0) {
                errors.push(
                    `${canonical.label} does not belong in the ${group.label ?? label} group.`,
                );
            }

            if (index >= 0 && index < lastIndex) {
                errors.push(
                    `Settings ${label} order is ${GROUPS[group.id]
                        .map(([pageLabel]) => pageLabel)
                        .join(
                            ', ',
                        )}, then product pages only in the domain group.`,
                );
            }

            lastIndex =
                index < 0 ? sharedOrder.length : Math.max(lastIndex, index);
        }
    }

    if (
        navigation.footer?.id !== FOOTER.id ||
        navigation.footer?.label !== FOOTER.label ||
        navigation.footer?.icon !== FOOTER.icon
    ) {
        errors.push(
            'Settings must end with the "Report a Bug" footer using the Bug icon.',
        );
    }

    const hasAiGroup = groupIds.includes('ai');

    for (const pageId of standardPageIds) {
        const page = pagesById.get(pageId);
        const isRequired = Object.values(REQUIRED_PAGES)
            .flat()
            .includes(pageId);
        const isAiPage = page.groupId === 'ai';

        if (presentIds.has(pageId)) {
            continue;
        }

        if (isRequired) {
            continue;
        }

        if (isAiPage && !hasAiGroup) {
            continue;
        }

        if (pageId === 'models' && hasAiGroup) {
            errors.push('Settings AI needs Models.');

            continue;
        }

        if (!ABSENT_ALLOWED.has(pageId)) {
            errors.push(
                `Settings is missing ${page.label} (${pageId}): add it under ${page.groupId} (empty state allowed); only AI → Tools may use absentPages.`,
            );

            continue;
        }

        const absent = absentPages[pageId];

        if (absent === undefined) {
            errors.push(
                `Settings is missing ${page.label} (${pageId}): add it under ${page.groupId}, or document it in settingsUi.absentPages.`,
            );
        } else {
            const error = divergenceError(pageId, absent);

            if (error) {
                errors.push(error);
            }
        }
    }

    for (const pageId of Object.keys(absentPages)) {
        if (presentIds.has(pageId)) {
            errors.push(
                `Remove stale absentPages entry "${pageId}" (the page is in the manifest).`,
            );
        } else if (!pagesById.has(pageId)) {
            errors.push(`Unknown settingsUi.absentPages entry "${pageId}".`);
        } else if (!ABSENT_ALLOWED.has(pageId)) {
            errors.push(
                `absentPages "${pageId}" is not allowed; ship the page (empty state ok). Only "tools" may be absent.`,
            );
        }
    }

    const location = navigation.apiKeyLocation;
    const displayedLocation = itemGroups.get('api-keys');

    if (location !== undefined || displayedLocation !== undefined) {
        if (location !== 'account' || displayedLocation !== 'account') {
            errors.push(
                'API keys live only under Account; set apiKeyLocation to "account" and place the page there.',
            );
        }
    }

    return presentIds;
}

/** Candidate Inertia page files for a settings nav id. */
function settingsPageCandidates(aliasRoot, itemId) {
    return [
        path.join(aliasRoot, 'pages', 'settings', `${itemId}.tsx`),
        path.join(aliasRoot, 'pages', 'settings', itemId, 'index.tsx'),
    ];
}

/** Each standard manifest entry must resolve to a real settings page on disk. */
function checkStandardPageFiles({
    navigation,
    absentPages,
    appRoot,
    aliasRoot,
    errors,
}) {
    if (!Array.isArray(navigation?.groups)) {
        return;
    }

    for (const group of navigation.groups) {
        if (!group || group.id === 'domain' || !Array.isArray(group.items)) {
            continue;
        }

        for (const item of group.items) {
            if (!item?.id || typeof item.id !== 'string') {
                continue;
            }

            if (
                absentPages[item.id] !== undefined &&
                ABSENT_ALLOWED.has(item.id)
            ) {
                continue;
            }

            const exists = settingsPageCandidates(aliasRoot, item.id).some(
                (file) => fs.existsSync(path.join(appRoot, file)),
            );

            if (!exists) {
                errors.push(
                    `Settings page for "${item.id}" is missing under pages/settings (add ${item.id}.tsx or ${item.id}/index.tsx).`,
                );
            }
        }
    }
}

/** True when the path is the Account settings API key route. */
function isSettingsApiKeyRoute(file, aliasRoot) {
    const normalized = path.normalize(file);

    return settingsPageCandidates(aliasRoot, 'api-keys').includes(normalized);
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
    const absentPages = config.absentPages ?? {};
    const errors = [];
    const layout =
        config.layout ?? path.join(aliasRoot, 'layouts/settings/layout.tsx');

    if (
        typeof config !== 'object' ||
        Array.isArray(config) ||
        !isSourcePath(layout) ||
        typeof divergences !== 'object' ||
        Array.isArray(divergences) ||
        typeof absentPages !== 'object' ||
        Array.isArray(absentPages)
    ) {
        return [
            'settingsUi needs a relative layout TSX path, a divergences object and an absentPages object.',
        ];
    }

    for (const [name, divergence] of Object.entries(divergences)) {
        if (VOID_DIVERGENCES.includes(name)) {
            errors.push(
                `Divergence "${name}" is void: API keys live under Account; Jobs and System live under System.`,
            );

            continue;
        }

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
    const routePages = ['api-keys.tsx', 'api-keys/index.tsx'].map((route) =>
        path.join(aliasRoot, 'pages', 'settings', route),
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
                checkNavigation(navigation, absentPages, navigationErrors);
                checkStandardPageFiles({
                    navigation,
                    absentPages,
                    appRoot,
                    aliasRoot,
                    errors: navigationErrors,
                });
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

        if (
            hasLayout &&
            !hasImport(
                source,
                'settingsNavigationIcons',
                '@/components/settings-navigation',
            )
        ) {
            navigationErrors.push(
                `${layout} must import settingsNavigationIcons so every product uses the same Lucide icons.`,
            );
        }
    }

    const location = navigation?.apiKeyLocation;
    const apiKeyErrors = [];
    const configuredFiles = config.apiKeys;
    const hasApiKeys =
        location !== undefined ||
        existingPages.length > 0 ||
        configuredFiles !== undefined;

    if (hasApiKeys) {
        if (location === undefined) {
            navigationErrors.push(
                'Declare apiKeyLocation as "account" in the settings-navigation.json for the API keys screen.',
            );
        }

        const screenFiles =
            configuredFiles === undefined ? existingPages : configuredFiles;
        const routePage =
            Array.isArray(configuredFiles) && configuredFiles.length > 0
                ? path.normalize(configuredFiles[0])
                : existingPages[0];

        if (configuredFiles === undefined && existingPages.length !== 1) {
            apiKeyErrors.push(
                'The API key page must appear only under settings, matching apiKeyLocation "account".',
            );
        }

        if (!Array.isArray(screenFiles) || screenFiles.length === 0) {
            apiKeyErrors.push(
                'List the API key page and any split components in settingsUi.apiKeys.',
            );
        } else if (!routePage || !isSettingsApiKeyRoute(routePage, aliasRoot)) {
            apiKeyErrors.push(
                'settingsUi.apiKeys[0] must be the Account settings API key route (pages/settings/api-keys.tsx or api-keys/index.tsx).',
            );
        } else {
            const sources = apiKeySources(
                screenFiles,
                routePage,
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
