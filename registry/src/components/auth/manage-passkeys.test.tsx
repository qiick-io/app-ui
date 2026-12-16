import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ManagePasskeys } from './manage-passkeys';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, options?: { date?: string; name?: string }) => {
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
                'managePasskeys.lastUsed': `Last used ${options?.date ?? ''}`,
                'managePasskeys.deleteConfirmTitle': 'Remove passkey',
                'managePasskeys.deleteConfirmDescription': `Remove the "${options?.name ?? ''}" passkey? You will no longer be able to use it to sign in.`,
                'managePasskeys.deleteConfirm': 'Remove passkey',
                'managePasskeys.unsupported':
                    'Passkeys are not supported in this browser.',
                'managePasskeys.needHttps': 'Passkeys need HTTPS.',
                'common.cancel': 'Cancel',
                'common.delete': 'Delete',
            };

            return labels[key] ?? key;
        },
    }),
}));

afterEach(() => {
    cleanup();
});

const samplePasskey = {
    id: 7,
    name: 'Chrome on Mac',
    createdAtDiff: '2 days ago',
};

describe('ManagePasskeys', () => {
    it('shows the empty line once and does not repeat the description under it', () => {
        render(
            <ManagePasskeys
                passkeys={[]}
                isSupported
                isRegistering={false}
                registerErrorMessage={null}
                deletingPasskeyId={null}
                onRegister={vi.fn()}
                onDelete={vi.fn()}
            />,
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

    it('gives each mounted section unique name and error ids', () => {
        const { container } = render(
            <>
                <ManagePasskeys
                    passkeys={[]}
                    isSupported
                    isRegistering={false}
                    registerErrorMessage="first error"
                    deletingPasskeyId={null}
                    onRegister={vi.fn()}
                    onDelete={vi.fn()}
                />
                <ManagePasskeys
                    passkeys={[]}
                    isSupported
                    isRegistering={false}
                    registerErrorMessage="second error"
                    deletingPasskeyId={null}
                    onRegister={vi.fn()}
                    onDelete={vi.fn()}
                />
            </>,
        );

        const nameInputs = container.querySelectorAll(
            '[data-test="passkey-name-input"]',
        );
        expect(nameInputs).toHaveLength(2);
        expect(nameInputs[0]?.id).not.toBe(nameInputs[1]?.id);

        const firstLabel = screen.getAllByText('Passkey name')[0];
        expect(firstLabel?.getAttribute('for')).toBe(nameInputs[0]?.id);

        const describedBy = nameInputs[0]?.getAttribute('aria-describedby');
        expect(describedBy).toBeTruthy();
        expect(container.querySelector(`#${describedBy}`)?.textContent).toBe(
            'first error',
        );
    });

    it('shows the unsupported reason in visible text for keyboard users', () => {
        const { rerender, container } = render(
            <ManagePasskeys
                passkeys={[]}
                isSupported={false}
                isRegistering={false}
                registerErrorMessage={null}
                deletingPasskeyId={null}
                unsupportedReason="browser"
                onRegister={vi.fn()}
                onDelete={vi.fn()}
            />,
        );

        expect(
            container.querySelector('[data-test="passkey-unsupported-message"]')
                ?.textContent,
        ).toBe('Passkeys are not supported in this browser.');

        rerender(
            <ManagePasskeys
                passkeys={[]}
                isSupported={false}
                isRegistering={false}
                registerErrorMessage={null}
                deletingPasskeyId={null}
                unsupportedReason="https"
                onRegister={vi.fn()}
                onDelete={vi.fn()}
            />,
        );

        expect(
            container.querySelector('[data-test="passkey-unsupported-message"]')
                ?.textContent,
        ).toBe('Passkeys need HTTPS.');
    });

    it('confirms before deleting and leaves the credential alone on cancel', () => {
        const onDelete = vi.fn();

        render(
            <ManagePasskeys
                passkeys={[samplePasskey]}
                isSupported
                isRegistering={false}
                registerErrorMessage={null}
                deletingPasskeyId={null}
                onRegister={vi.fn()}
                onDelete={onDelete}
            />,
        );

        fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

        const dialog = screen.getByRole('alertdialog', {
            name: 'Remove passkey',
        });
        expect(
            within(dialog).getByText(
                'Remove the "Chrome on Mac" passkey? You will no longer be able to use it to sign in.',
            ),
        ).toBeTruthy();

        fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
        expect(onDelete).not.toHaveBeenCalled();
        expect(screen.queryByRole('alertdialog')).toBeNull();
    });

    it('deletes only the confirmed passkey', () => {
        const onDelete = vi.fn();

        render(
            <ManagePasskeys
                passkeys={[
                    samplePasskey,
                    {
                        id: 9,
                        name: 'Phone',
                        createdAtDiff: '1 day ago',
                    },
                ]}
                isSupported
                isRegistering={false}
                registerErrorMessage={null}
                deletingPasskeyId={null}
                onRegister={vi.fn()}
                onDelete={onDelete}
            />,
        );

        const deleteButtons = screen.getAllByRole('button', {
            name: 'Delete',
        });
        fireEvent.click(deleteButtons[1]!);

        const dialog = screen.getByRole('alertdialog', {
            name: 'Remove passkey',
        });
        fireEvent.click(
            within(dialog).getByRole('button', { name: 'Remove passkey' }),
        );

        expect(onDelete).toHaveBeenCalledTimes(1);
        expect(onDelete).toHaveBeenCalledWith(9);
    });

    it('returns focus to the Delete button that opened the dialog on cancel', async () => {
        const onDelete = vi.fn();

        render(
            <ManagePasskeys
                passkeys={[
                    samplePasskey,
                    {
                        id: 9,
                        name: 'Phone',
                        createdAtDiff: '1 day ago',
                    },
                ]}
                isSupported
                isRegistering={false}
                registerErrorMessage={null}
                deletingPasskeyId={null}
                onRegister={vi.fn()}
                onDelete={onDelete}
            />,
        );

        const deleteButtons = screen.getAllByRole('button', {
            name: 'Delete',
        });
        const secondDeleteButton = deleteButtons[1]!;
        secondDeleteButton.focus();
        fireEvent.click(secondDeleteButton);

        const dialog = screen.getByRole('alertdialog', {
            name: 'Remove passkey',
        });
        fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

        expect(onDelete).not.toHaveBeenCalled();
        expect(screen.queryByRole('alertdialog')).toBeNull();
        await waitFor(() => {
            expect(document.activeElement).toBe(secondDeleteButton);
        });
    });

    it('scopes cancel focus to the instance when two sections share a passkey id', async () => {
        const onDeleteFirst = vi.fn();
        const onDeleteSecond = vi.fn();

        render(
            <>
                <ManagePasskeys
                    passkeys={[samplePasskey]}
                    isSupported
                    isRegistering={false}
                    registerErrorMessage={null}
                    deletingPasskeyId={null}
                    onRegister={vi.fn()}
                    onDelete={onDeleteFirst}
                />
                <ManagePasskeys
                    passkeys={[samplePasskey]}
                    isSupported
                    isRegistering={false}
                    registerErrorMessage={null}
                    deletingPasskeyId={null}
                    onRegister={vi.fn()}
                    onDelete={onDeleteSecond}
                />
            </>,
        );

        const deleteButtons = screen.getAllByRole('button', {
            name: 'Delete',
        });
        expect(deleteButtons).toHaveLength(2);
        const secondInstanceDelete = deleteButtons[1]!;
        secondInstanceDelete.focus();
        fireEvent.click(secondInstanceDelete);

        const dialog = screen.getByRole('alertdialog', {
            name: 'Remove passkey',
        });
        fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

        expect(onDeleteFirst).not.toHaveBeenCalled();
        expect(onDeleteSecond).not.toHaveBeenCalled();
        expect(screen.queryByRole('alertdialog')).toBeNull();
        await waitFor(() => {
            expect(document.activeElement).toBe(secondInstanceDelete);
        });
    });

    it('omits the creation label when no date is available', () => {
        render(
            <ManagePasskeys
                passkeys={[{ id: 1, name: 'Untitled key' }]}
                isSupported
                isRegistering={false}
                registerErrorMessage={null}
                deletingPasskeyId={null}
                onRegister={vi.fn()}
                onDelete={vi.fn()}
            />,
        );

        expect(screen.getByText('Untitled key')).toBeTruthy();
        expect(screen.queryByText(/^Added/)).toBeNull();
    });
});
