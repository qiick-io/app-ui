import { useState } from 'react';
import { DataTable } from '@/components/admin/data-table';
import { ApiKeyDetailDrawer } from '@/components/api-keys/api-key-detail-drawer';
import {
    ApiKeyRevokeDialog,
    useApiKeyColumns,
} from '@/components/api-keys/api-key-list-row';
import type { ApiKeyListRow } from '@/components/api-keys/api-key-list-row';

const KEYS: ApiKeyListRow[] = [
    {
        id: 1,
        name: 'Zapier sync',
        key_prefix: 'qk_7fK2pQ9x',
        scopes: ['posts:write', 'files:read', 'webhooks:read'],
        effective_access: {
            can: 'This key can edit posts and read files.',
            cannot: 'It cannot change settings or manage users.',
        },
        expires_at: '2027-03-01T00:00:00Z',
        last_used_at: '2026-11-16T09:12:00Z',
        revoked_at: null,
    },
    {
        id: 2,
        name: 'Claude Desktop',
        key_prefix: 'qk_Lm4vT8nR',
        scopes: ['posts:read'],
        effective_access: {
            can: 'This key can read posts.',
            cannot: 'It cannot edit posts or access files.',
        },
        expires_at: null,
        last_used_at: null,
        revoked_at: null,
    },
    {
        id: 3,
        name: 'Old import script',
        key_prefix: 'qk_1sW6yZ3b',
        scopes: ['posts:read'],
        effective_access: {
            can: 'This key has expired.',
            cannot: 'It cannot access any resources.',
        },
        expires_at: '2026-10-01T00:00:00Z',
        last_used_at: '2026-09-30T18:40:00Z',
        revoked_at: null,
    },
    {
        id: 4,
        name: 'Leaked CI key',
        key_prefix: 'qk_C5dH0jE2',
        scopes: [],
        effective_access: {
            can: 'This key has been revoked.',
            cannot: 'It cannot access any resources.',
        },
        expires_at: null,
        last_used_at: '2026-08-02T11:05:00Z',
        revoked_at: '2026-08-02T11:30:00Z',
    },
];

/** Demonstrate compact scopes in the table and full access in the saved key detail. */
export default function ApiKeyListRowDemo({
    isDetailInitiallyOpen = false,
}: {
    isDetailInitiallyOpen?: boolean;
}) {
    const [selectedKey, setSelectedKey] = useState<ApiKeyListRow | null>(
        isDetailInitiallyOpen ? KEYS[0] : null,
    );
    const [pendingRevokeKey, setPendingRevokeKey] =
        useState<ApiKeyListRow | null>(null);
    const columns = useApiKeyColumns<ApiKeyListRow>({
        onRotate: () => undefined,
        onRevoke: setPendingRevokeKey,
        timeZone: 'UTC',
    });

    return (
        <>
            <DataTable
                columns={columns}
                data={KEYS}
                getRowId={(key) => String(key.id)}
                onRowClick={setSelectedKey}
            />
            <ApiKeyDetailDrawer
                apiKey={selectedKey}
                timeZone="UTC"
                onClose={() => setSelectedKey(null)}
            />
            <ApiKeyRevokeDialog
                keyName={pendingRevokeKey?.name ?? null}
                onOpenChange={(isNextOpen) => {
                    if (!isNextOpen) {
                        setPendingRevokeKey(null);
                    }
                }}
                onConfirm={() => setPendingRevokeKey(null)}
            />
        </>
    );
}
