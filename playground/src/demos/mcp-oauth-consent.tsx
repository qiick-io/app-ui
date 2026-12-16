import { useState } from 'react';
import { ApiKeyEffectiveAccess } from '@/components/api-keys/api-key-effective-access';
import {
    McpOAuthConsent,
    mcpOAuthConsentDefaultScopes,
} from '@/components/mcp-oauth/mcp-oauth-consent';

const SCOPE_OPTIONS = [
    { value: 'projects:read', label: 'projects:read', isGrantable: true },
    { value: 'reports:read', label: 'reports:read', isGrantable: true },
    { value: 'reports:write', label: 'reports:write', isGrantable: true },
    { value: 'exceptions:read', label: 'exceptions:read', isGrantable: true },
    {
        value: 'exceptions:write',
        label: 'exceptions:write',
        isGrantable: false,
    },
    {
        value: 'maintenance-windows:write',
        label: 'maintenance-windows:write',
        isGrantable: true,
    },
];

const RESOURCES = [
    {
        resource: 'projects',
        label: 'Projects',
        description:
            'No access hides projects. Read lists them. Write creates and updates them.',
    },
    {
        resource: 'reports',
        label: 'Health reports',
        description:
            'No access hides reports. Read views them. Write creates and updates them.',
    },
    {
        resource: 'exceptions',
        label: 'Exceptions',
        description:
            'No access hides exceptions. Read views them. Write resolves and updates them.',
    },
    {
        resource: 'maintenance-windows',
        label: 'Maintenance windows',
        description:
            'No access hides windows. Read lists them. Write creates windows that mute alerts while you deploy.',
    },
];

/** An Excubia-like request from a desktop client: one organisation, one capped resource. */
export default function McpOAuthConsentDemo() {
    const [scopes, setScopes] = useState(() =>
        mcpOAuthConsentDefaultScopes(SCOPE_OPTIONS),
    );

    return (
        <div className="max-w-xl">
            <McpOAuthConsent
                client={{
                    name: 'Claude Code (excubia)',
                    redirectHost: 'localhost',
                    isNameSelfAsserted: true,
                    isRedirectLoopback: true,
                }}
                scopeOptions={SCOPE_OPTIONS}
                resources={RESOURCES}
                organisations={[
                    { value: 'org-1', label: 'Acme Ltd', isGrantable: true },
                ]}
                organisation="org-1"
                canGrant
                scopes={scopes}
                onScopesChange={setScopes}
                onOrganisationChange={() => {}}
                onApprove={() => {}}
                onDeny={() => {}}
                // The playground has no server: show the summary a product would return.
                effectiveAccess={
                    <ApiKeyEffectiveAccess
                        summary={{
                            can: 'This client can read projects, health reports and exceptions, write reports and open maintenance windows in Acme Ltd.',
                            cannot: 'It cannot resolve exceptions: your role does not allow it.',
                        }}
                    />
                }
            />
        </div>
    );
}
