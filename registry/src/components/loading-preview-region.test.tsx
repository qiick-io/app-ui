import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LoadingPreviewRegion } from '@/components/loading-preview-region';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => (key === 'a11y.loading' ? 'Loading' : key),
    }),
}));

describe('LoadingPreviewRegion', () => {
    it('keeps the live region empty until loading starts', () => {
        const { container, rerender } = render(
            <LoadingPreviewRegion isLoading={false}>
                <p>Content</p>
            </LoadingPreviewRegion>,
        );

        const liveRegion = container.querySelector('[aria-live="polite"]');

        expect(liveRegion).not.toBeNull();
        expect(liveRegion?.textContent).toBe('');

        rerender(
            <LoadingPreviewRegion isLoading loadingAnnouncement="Updating list">
                <p>Content</p>
            </LoadingPreviewRegion>,
        );

        expect(liveRegion?.textContent).toBe('Updating list');

        rerender(
            <LoadingPreviewRegion isLoading={false}>
                <p>Content</p>
            </LoadingPreviewRegion>,
        );

        expect(liveRegion?.textContent).toBe('');
    });
});
