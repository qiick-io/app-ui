import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ManagePasskeys } from './manage-passkeys';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, options?: { date?: string }) => {
            const labels: Record<string, string> = {
                'managePasskeys.title': 'Passkeys',
                'managePasskeys.description':
                    'Manage your passkeys for passwordless sign-in.',
                'managePasskeys.empty': 'No passkeys yet',
                'managePasskeys.name': 'Passkey name',
                'managePasskeys.namePlaceholder': 'e.g. MacBook Pro',
                'managePasskeys.add': 'Add passkey',
                'managePasskeys.delete': 'Delete',
                'managePasskeys.created': `Added ${options?.date ?? ''}`,
                'managePasskeys.unsupported': 'unsupported',
                'managePasskeys.needHttps': 'https',
            };

            return labels[key] ?? key;
        },
    }),
}));

afterEach(() => {
    cleanup();
});

describe('ManagePasskeys', () => {
    it('shows the empty line once and does not repeat the description under it', () => {
        render(
            <TooltipProvider>
                <ManagePasskeys
                    passkeys={[]}
                    isSupported
                    isRegistering={false}
                    registerErrorMessage={null}
                    deletingPasskeyId={null}
                    onRegister={vi.fn()}
                    onDelete={vi.fn()}
                />
            </TooltipProvider>,
        );

        expect(
            screen.getByText('Manage your passkeys for passwordless sign-in.'),
        ).toBeTruthy();
        expect(screen.getByText('No passkeys yet')).toBeTruthy();
        expect(
            screen.getAllByText(
                'Manage your passkeys for passwordless sign-in.',
            ),
        ).toHaveLength(1);
    });
});
