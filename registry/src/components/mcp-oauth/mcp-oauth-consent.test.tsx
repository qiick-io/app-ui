import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import {
    McpOAuthConsent,
    mcpOAuthConsentDefaultScopes,
    mcpOAuthConsentResources,
} from '@/components/mcp-oauth/mcp-oauth-consent';
import en from '../../../locales/en.json';

const SCOPE_OPTIONS = [
    { value: 'reports:read', label: 'reports:read', isGrantable: true },
    { value: 'reports:write', label: 'reports:write', isGrantable: false },
    { value: 'projects:read', label: 'projects:read', isGrantable: true },
    { value: 'not a scope', label: 'not a scope', isGrantable: true },
];

const SUMMARY = 'This client can read health reports.';

const CLIENT = {
    name: 'Claude Code',
    redirectHost: 'localhost',
    isNameSelfAsserted: true,
    isRedirectLoopback: true,
};

beforeAll(async () => {
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };

    await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { translation: en } },
    });
});

afterEach(cleanup);

it('offers only requested scopes and keeps ungrantable levels disabled', () => {
    const missingDescription =
        'No product description was provided for this permission. Confirm what the server allows before granting it.';

    expect(
        mcpOAuthConsentResources(
            [
                {
                    resource: 'reports',
                    label: 'Health reports',
                    description:
                        'No access hides reports. Read views them. Write creates and updates them.',
                },
                {
                    resource: 'files',
                    label: 'Files',
                    description:
                        'No access hides files. Read lists them. Write uploads and deletes.',
                },
            ],
            SCOPE_OPTIONS,
            missingDescription,
        ),
    ).toEqual([
        {
            resource: 'reports',
            label: 'Health reports',
            description:
                'No access hides reports. Read views them. Write creates and updates them.',
            availableActions: ['read', 'write'],
            disabledActions: ['write'],
        },
        {
            resource: 'projects',
            label: 'projects',
            description: missingDescription,
            availableActions: ['read'],
            disabledActions: [],
        },
    ]);
    expect(mcpOAuthConsentDefaultScopes(SCOPE_OPTIONS)).toEqual([
        'reports:read',
        'projects:read',
    ]);
});

it('never invents Read or Write claims when a consent row lacks a product description', () => {
    const missingDescription =
        'No product description was provided for this permission. Confirm what the server allows before granting it.';
    const [alertsRow] = mcpOAuthConsentResources(
        [],
        [{ value: 'alerts:write', label: 'alerts:write', isGrantable: true }],
        missingDescription,
    );

    expect(alertsRow?.description).toBe(missingDescription);
    expect(alertsRow?.description.toLowerCase()).not.toContain('read allows');
    expect(alertsRow?.availableActions).toEqual(['write']);
});

it('shows the organisation and warnings and approves the narrowed selection', () => {
    const onApprove = vi.fn();
    const onScopesChange = vi.fn();

    render(
        <McpOAuthConsent
            client={CLIENT}
            scopeOptions={SCOPE_OPTIONS}
            resources={[
                {
                    resource: 'reports',
                    label: 'Health reports',
                    description:
                        'No access hides reports. Read views them. Write creates and updates them.',
                },
            ]}
            organisations={[
                { value: 'org-1', label: 'Acme Ltd', isGrantable: true },
            ]}
            organisation="org-1"
            workspaceName="Production"
            canGrant
            scopes={['reports:read']}
            onScopesChange={onScopesChange}
            onOrganisationChange={vi.fn()}
            onApprove={onApprove}
            onDeny={vi.fn()}
            effectiveAccess={<p>{SUMMARY}</p>}
        />,
    );

    expect(screen.getByText('Acme Ltd')).toBeTruthy();
    expect(screen.getByText('Production')).toBeTruthy();
    expect(screen.getByText(en.mcpOAuth.consent.claimedName)).toBeTruthy();
    expect(screen.getByText(en.mcpOAuth.consent.loopback)).toBeTruthy();
    expect(
        screen.getByRole('region', { name: 'This client can…' }).textContent,
    ).toContain(SUMMARY);

    fireEvent.click(screen.getByRole('combobox', { name: 'Health reports' }));
    expect(
        screen
            .getByRole('option', { name: 'Write' })
            .hasAttribute('data-disabled'),
    ).toBe(true);
    fireEvent.click(screen.getByRole('option', { name: 'No access' }));
    expect(onScopesChange).toHaveBeenCalledWith([]);

    fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
    expect(onApprove).toHaveBeenCalledOnce();
});

it('blocks Connect until an organisation is chosen or when nothing is selected', () => {
    const props = {
        client: CLIENT,
        scopeOptions: SCOPE_OPTIONS,
        resources: [],
        canGrant: true,
        onScopesChange: vi.fn(),
        onOrganisationChange: vi.fn(),
        onApprove: vi.fn(),
        onDeny: vi.fn(),
    };
    const organisations = [
        { value: 'org-1', label: 'Acme Ltd', isGrantable: true },
        { value: 'org-2', label: 'Globex', isGrantable: true },
    ];
    const { rerender } = render(
        <McpOAuthConsent
            {...props}
            organisations={organisations}
            organisation=""
            scopes={['reports:read']}
        />,
    );
    const connect = () =>
        screen.getByRole<HTMLButtonElement>('button', { name: 'Connect' });

    expect(connect().disabled).toBe(true);

    rerender(
        <McpOAuthConsent
            {...props}
            organisations={organisations}
            organisation="org-2"
            scopes={[]}
        />,
    );
    expect(connect().disabled).toBe(true);

    rerender(
        <McpOAuthConsent
            {...props}
            organisations={organisations}
            organisation="org-2"
            scopes={['files:write']}
        />,
    );
    expect(connect().disabled).toBe(true);
});
