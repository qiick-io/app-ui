import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSlugAutofill } from '@/hooks/use-slug-autofill';

describe('useSlugAutofill', () => {
    it('suggests a slug from the name until the user edits the slug', () => {
        const { result } = renderHook(() => useSlugAutofill());

        expect(result.current.suggestSlug('FileGrant')).toBe('filegrant');
        expect(result.current.suggestSlug('R&D')).toBe('rd');
        expect(result.current.suggestSlug('user@example.com')).toBe(
            'user-at-examplecom',
        );

        act(() => {
            result.current.setHasEditedSlug(true);
        });

        expect(result.current.suggestSlug('Other Name')).toBeUndefined();
    });

    it('resumes suggestions after reset', () => {
        const { result } = renderHook(() => useSlugAutofill());

        act(() => {
            result.current.setHasEditedSlug(true);
        });

        expect(result.current.suggestSlug('FileGrant')).toBeUndefined();

        act(() => {
            result.current.setHasEditedSlug(false);
        });

        expect(result.current.suggestSlug('FileGrant')).toBe('filegrant');
    });

    it('does not suggest on edit mode', () => {
        const { result } = renderHook(() =>
            useSlugAutofill({ isCreate: false }),
        );

        expect(result.current.suggestSlug('FileGrant')).toBeUndefined();
    });

    it('keeps a trailing hyphen while the name still ends in a separator', () => {
        const { result } = renderHook(() => useSlugAutofill());

        expect(result.current.suggestSlug('hello ')).toBe('hello-');
        expect(result.current.suggestSlug('hello-')).toBe('hello-');
        expect(result.current.suggestSlug('hello')).toBe('hello');
    });

    it('trims to maximumLength without a trailing hyphen', () => {
        const { result } = renderHook(() =>
            useSlugAutofill({ maximumLength: 8 }),
        );

        expect(result.current.suggestSlug('FileGrant Extra')).toBe('filegran');
        expect(result.current.suggestSlug('hello-world-extra')).toBe(
            'hello-wo',
        );
    });
});
