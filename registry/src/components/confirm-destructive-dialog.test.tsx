import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDestructiveDialog } from '@/components/confirm-destructive-dialog';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

afterEach(() => {
    cleanup();
});

describe('ConfirmDestructiveDialog', () => {
    it('keeps Cancel enabled when confirmDisabled is set', () => {
        render(
            <ConfirmDestructiveDialog
                open
                onOpenChange={() => undefined}
                title="Empty trash?"
                description="Loading count…"
                confirmDisabled
                onConfirm={() => undefined}
            />,
        );

        expect(
            screen.getByRole('button', { name: 'common.cancel' }),
        ).toHaveProperty('disabled', false);
        expect(
            screen.getByRole('button', { name: 'common.delete' }),
        ).toHaveProperty('disabled', true);
    });

    it('disables Cancel and Confirm buttons while confirming is set', () => {
        render(
            <ConfirmDestructiveDialog
                open
                onOpenChange={() => undefined}
                title="Empty trash?"
                description="Queueing…"
                confirming
                onConfirm={() => undefined}
            />,
        );

        expect(
            screen.getByRole('button', { name: 'common.cancel' }),
        ).toHaveProperty('disabled', true);
        expect(
            screen.getByRole('button', { name: 'common.delete' }),
        ).toHaveProperty('disabled', true);
    });

    it('renders an outline Retry slot that does not run onConfirm', () => {
        const onConfirm = vi.fn();
        const onRetry = vi.fn();

        render(
            <ConfirmDestructiveDialog
                open
                onOpenChange={() => undefined}
                title="Empty trash?"
                description="Count unavailable."
                confirmDisabled
                error="Request failed."
                onRetry={onRetry}
                onConfirm={onConfirm}
            />,
        );

        fireEvent.click(screen.getByRole('button', { name: 'common.retry' }));
        expect(onRetry).toHaveBeenCalledTimes(1);
        expect(onConfirm).not.toHaveBeenCalled();
        expect(
            screen.getByRole('button', { name: 'common.cancel' }),
        ).toHaveProperty('disabled', false);
    });
});
