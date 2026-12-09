import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useSlugAutofill } from '@/hooks/use-slug-autofill';

it('suggests a valid create slug until it is edited and starts fresh on reset', () => {
    const { result, rerender } = renderHook(
        ({ isCreate }) => useSlugAutofill({ isCreate, maximumLength: 12 }),
        { initialProps: { isCreate: true } },
    );

    expect(result.current.suggestSlug(' — Ácmé @ Ltd! ')).toBe('acme-ltd');
    expect(result.current.suggestSlug('Acme London-West')).toBe('acme-london');
    expect(result.current.suggestSlug('')).toBe('');

    act(() => result.current.setHasEditedSlug(true));
    expect(result.current.suggestSlug('Another name')).toBeUndefined();

    act(() => result.current.setHasEditedSlug(false));
    expect(result.current.suggestSlug('Another name')).toBe('another-name');

    rerender({ isCreate: false });
    expect(result.current.suggestSlug('Renamed company')).toBeUndefined();
});
