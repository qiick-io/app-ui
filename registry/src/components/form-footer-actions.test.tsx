import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FormFooterActions } from '@/components/form-footer-actions';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

function mockMatchMedia(isDesktop: boolean): void {
    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: (query: string) => ({
            matches: isDesktop && query.includes('min-width: 640px'),
            media: query,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        }),
    });
}

afterEach(() => {
    cleanup();
    mockMatchMedia(true);
});

describe('FormFooterActions', () => {
    it('disables every slot and spins the auxiliary while it is processing', () => {
        mockMatchMedia(true);

        const onPrimaryClick = vi.fn();
        const onCancel = vi.fn();
        const onAuxiliaryClick = vi.fn();

        render(
            <FormFooterActions
                primaryLabel="Create API key"
                primaryType="button"
                onPrimaryClick={onPrimaryClick}
                onCancel={onCancel}
                auxiliaryAction={{
                    label: 'Test connection',
                    onClick: onAuxiliaryClick,
                }}
                isProcessing
                processingSlot="auxiliary"
            />,
        );

        const group = screen.getByRole('group');
        const primary = within(group).getByRole('button', {
            name: 'Create API key',
        });
        const cancel = within(group).getByRole('button', {
            name: 'common.cancel',
        });
        const auxiliary = within(group).getByRole('button', {
            name: 'Test connection',
        });

        expect(primary).toHaveProperty('disabled', true);
        expect(cancel).toHaveProperty('disabled', true);
        expect(auxiliary).toHaveProperty('disabled', true);
        expect(auxiliary.getAttribute('aria-busy')).toBe('true');

        fireEvent.click(primary);
        fireEvent.click(cancel);
        fireEvent.click(auxiliary);

        expect(onPrimaryClick).not.toHaveBeenCalled();
        expect(onCancel).not.toHaveBeenCalled();
        expect(onAuxiliaryClick).not.toHaveBeenCalled();
    });

    it('keeps desktop Tab order as auxiliary, Cancel, primary', () => {
        mockMatchMedia(true);

        render(
            <FormFooterActions
                primaryLabel="Create API key"
                primaryType="button"
                onCancel={() => undefined}
                auxiliaryAction={{
                    label: 'Test connection',
                    onClick: () => undefined,
                }}
            />,
        );

        const labels = within(screen.getByRole('group'))
            .getAllByRole('button')
            .map((button) => button.textContent);

        expect(labels).toEqual([
            'Test connection',
            'common.cancel',
            'Create API key',
        ]);
    });

    it('keeps phone Tab order as primary, auxiliary, Cancel', () => {
        mockMatchMedia(false);

        render(
            <FormFooterActions
                primaryLabel="Create API key"
                primaryType="button"
                onCancel={() => undefined}
                auxiliaryAction={{
                    label: 'Test connection',
                    onClick: () => undefined,
                }}
            />,
        );

        const labels = within(screen.getByRole('group'))
            .getAllByRole('button')
            .map((button) => button.textContent);

        expect(labels).toEqual([
            'Create API key',
            'Test connection',
            'common.cancel',
        ]);
    });

    it('opens ConfirmDestructiveDialog before running the destructive action', () => {
        mockMatchMedia(true);

        const onDestructiveClick = vi.fn();

        render(
            <FormFooterActions
                primaryLabel="Save credential"
                primaryType="button"
                onCancel={() => undefined}
                destructiveAction={{
                    label: 'Delete credential',
                    confirmTitle: 'Delete this credential?',
                    confirmDescription: 'The secret stops working.',
                    onClick: onDestructiveClick,
                }}
            />,
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'Delete credential' }),
        );

        expect(onDestructiveClick).not.toHaveBeenCalled();

        const confirmDialog = screen.getByRole('alertdialog', {
            name: 'Delete this credential?',
        });

        fireEvent.click(
            within(confirmDialog).getByRole('button', {
                name: 'Delete credential',
            }),
        );

        expect(onDestructiveClick).toHaveBeenCalledOnce();
    });

    it('keeps an empty polite status region mounted when status is null', () => {
        mockMatchMedia(true);

        render(
            <FormFooterActions
                primaryLabel="Save"
                primaryType="submit"
                status={null}
            />,
        );

        const status = screen.getByRole('status');

        expect(status).toBeTruthy();
        expect(status.textContent).toBe('');
    });

    it('keeps the Cancel/primary cluster right-aligned for wrapped desktop rows', () => {
        mockMatchMedia(true);

        render(
            <FormFooterActions
                primaryLabel="Create API key"
                primaryType="button"
                onCancel={() => undefined}
                auxiliaryAction={{
                    label: 'Test connection',
                    onClick: () => undefined,
                }}
                destructiveAction={{
                    label: 'Delete draft',
                    confirmTitle: 'Delete?',
                    confirmDescription: 'Gone.',
                    onClick: () => undefined,
                }}
            />,
        );

        const primary = screen.getByRole('button', { name: 'Create API key' });
        const endCluster = primary.parentElement;

        expect(endCluster?.className).toContain('ml-auto');
        expect(endCluster?.className).toContain('justify-end');
        expect(endCluster?.className).toContain('grow');
    });
});
