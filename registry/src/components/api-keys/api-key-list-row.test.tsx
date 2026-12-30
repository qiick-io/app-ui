import { cleanup, render, screen, within } from '@testing-library/react';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { afterEach, expect, it } from 'vitest';
import { DataTable } from '@/components/admin/data-table';
import { useApiKeyColumns } from '@/components/api-keys/api-key-list-row';
import type { ApiKeyListRow } from '@/components/api-keys/api-key-list-row';
import { TooltipProvider } from '@/components/ui/tooltip';
import de from '../../../locales/de.json';

const lastUsedAt = '2026-11-26T12:05:00Z';
const expiresAt = '2026-11-26T12:10:00Z';
const keys: ApiKeyListRow[] = [
    {
        id: 'used',
        name: 'Backup key',
        key_prefix: 'qk_first',
        scopes: ['brain:write', 'files:read', 'sources:read'],
        effective_access: {
            can: 'This key can read the brain.',
            cannot: 'It cannot change settings.',
        },
        expires_at: expiresAt,
        last_used_at: lastUsedAt,
        revoked_at: expiresAt,
    },
    {
        id: 'unused',
        name: 'Unused key',
        key_prefix: 'qk_second',
        scopes: [],
        expires_at: null,
        last_used_at: null,
        revoked_at: expiresAt,
    },
];

const accountTimeZone = 'America/New_York';

/** Renders the registry columns through the same table that product pages use. */
function ApiKeyTable({ timeZone = accountTimeZone }: { timeZone?: string }) {
    const columns = useApiKeyColumns<ApiKeyListRow>({
        onRevoke: () => undefined,
        timeZone,
    });

    return (
        <TooltipProvider>
            <DataTable
                columns={columns}
                data={keys}
                getRowId={(key) => String(key.id)}
            />
        </TooltipProvider>
    );
}

afterEach(cleanup);

it('shows the localized date and time in the caller IANA zone and labels null values', async () => {
    const i18n = createInstance();
    await i18n.init({ lng: 'de', resources: { de: { translation: de } } });

    render(
        <I18nextProvider i18n={i18n}>
            <ApiKeyTable />
        </I18nextProvider>,
    );

    const dateTimeFormat = new Intl.DateTimeFormat('de', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: accountTimeZone,
    });
    const browserZoneFormat = new Intl.DateTimeFormat('de', {
        dateStyle: 'medium',
        timeStyle: 'short',
    });
    const usedRow = within(screen.getByRole('row', { name: /Backup key/ }));
    const unusedRow = within(screen.getByRole('row', { name: /Unused key/ }));
    const expectedLastUsed = dateTimeFormat.format(new Date(lastUsedAt));
    const browserLastUsed = browserZoneFormat.format(new Date(lastUsedAt));

    expect(
        usedRow.getByRole('cell', {
            name: expectedLastUsed,
        }),
    ).toBeTruthy();
    expect(
        usedRow.getByRole('cell', {
            name: dateTimeFormat.format(new Date(expiresAt)),
        }),
    ).toBeTruthy();

    if (expectedLastUsed !== browserLastUsed) {
        expect(
            usedRow.queryByRole('cell', { name: browserLastUsed }),
        ).toBeNull();
    }

    expect(
        unusedRow.getByRole('cell', { name: de.apiKeys.list.neverUsed }),
    ).toBeTruthy();
    expect(
        unusedRow.getByRole('cell', { name: de.apiKeys.list.never }),
    ).toBeTruthy();
});

it('pins Name and Actions in the shared table without page-specific configuration', async () => {
    const i18n = createInstance();
    await i18n.init({ lng: 'de', resources: { de: { translation: de } } });

    render(
        <I18nextProvider i18n={i18n}>
            <ApiKeyTable />
        </I18nextProvider>,
    );

    const headers = screen.getAllByRole('columnheader');
    expect(headers[0].textContent).toBe(de.apiKeys.list.name);
    expect(headers[0].dataset.pinned).toBe('left');
    expect(headers.at(-1)?.textContent).toBe(de.apiKeys.list.actions);
    expect(headers.at(-1)?.dataset.pinned).toBe('right');

    const cells = within(
        screen.getByRole('row', { name: /Backup key/ }),
    ).getAllByRole('cell');
    expect(cells[0].dataset.pinned).toBe('left');
    expect(cells.at(-1)?.dataset.pinned).toBe('right');
});

it('keeps Permissions to compact scope badges when a saved key has an access summary', async () => {
    const i18n = createInstance();
    await i18n.init({ lng: 'de', resources: { de: { translation: de } } });

    render(
        <I18nextProvider i18n={i18n}>
            <ApiKeyTable />
        </I18nextProvider>,
    );

    const usedRow = within(screen.getByRole('row', { name: /Backup key/ }));
    expect(usedRow.getByText('brain: write')).toBeTruthy();
    expect(usedRow.getByText('files: read')).toBeTruthy();
    expect(
        usedRow.getByRole('button', { name: '1 weitere Berechtigung' })
            .textContent,
    ).toBe('+1');
    expect(usedRow.queryByText('This key can read the brain.')).toBeNull();
});
