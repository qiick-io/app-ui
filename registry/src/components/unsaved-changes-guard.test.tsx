import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UnsavedChangesGuard } from '@/components/unsaved-changes-guard';

const { listeners, visit } = vi.hoisted(() => ({
    listeners: new Set<(event: Event) => void>(),
    visit: vi.fn(),
}));

vi.mock('@inertiajs/react', () => ({
    router: {
        on: (_name: string, listener: (event: Event) => void) => {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
        visit,
    },
}));

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

afterEach(() => {
    vi.clearAllMocks();
});

describe('unsaved changes guard', () => {
    it('protects dirty Inertia visits and replays the original target once after discard', () => {
        const onDiscard = vi.fn();
        const { unmount } = render(
            <UnsavedChangesGuard isDirty onDiscard={onDiscard} />,
        );
        const target = new URL('https://example.test/other');
        const makeVisit = () =>
            new CustomEvent('visit', {
                cancelable: true,
                detail: {
                    visit: { method: 'get', url: target, preserveScroll: true },
                },
            });
        const navigate = (event: Event) => {
            for (const listener of listeners) {
                listener(event);
            }
        };
        const firstVisit = makeVisit();
        act(() => navigate(firstVisit));
        expect(firstVisit.defaultPrevented).toBe(true);
        fireEvent.click(
            screen.getByRole('button', { name: 'unsavedChanges.keepEditing' }),
        );
        expect(visit).not.toHaveBeenCalled();
        expect(onDiscard).not.toHaveBeenCalled();

        const secondVisit = makeVisit();
        act(() => navigate(secondVisit));
        fireEvent.click(
            screen.getByRole('button', { name: 'unsavedChanges.discard' }),
        );
        expect(secondVisit.defaultPrevented).toBe(true);
        expect(visit).toHaveBeenCalledExactlyOnceWith(
            target,
            expect.objectContaining({ preserveScroll: true }),
        );
        expect(onDiscard).toHaveBeenCalledOnce();
        unmount();
        expect(listeners.size).toBe(0);
    });
});
