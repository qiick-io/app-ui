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

afterEach(() => {
    cleanup();
});

describe('FormFooterActions', () => {
    it('disables every slot and spins the auxiliary while it is processing', () => {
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

    it('keeps Cancel before the primary in the accessibility tree', () => {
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
});
