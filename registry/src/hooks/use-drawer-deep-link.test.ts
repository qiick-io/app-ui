import { act, cleanup, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { useDrawerDeepLink } from './use-drawer-deep-link';

afterEach(() => {
    cleanup();
    window.history.replaceState(null, '', '/');
});

it('opens an edit link once, then preserves unrelated URL and history state', () => {
    const historyState = { inertia: 'encrypted' };
    window.history.replaceState(
        historyState,
        '',
        '/records?page=4&edit=42&new=1#notes',
    );
    const onEdit = vi.fn();
    const onNew = vi.fn();
    const { result } = renderHook(() => useDrawerDeepLink({ onEdit, onNew }), {
        wrapper: StrictMode,
    });

    expect(onEdit).toHaveBeenCalledExactlyOnceWith('42');
    expect(onNew).not.toHaveBeenCalled();

    act(() => result.current.syncNew());
    expect(window.location.search).toBe('?page=4&new=1');
    act(() => result.current.syncEdit('item/2'));
    expect(window.location.search).toBe('?page=4&edit=item%2F2');
    act(() => result.current.syncClosed());
    expect(window.location.search).toBe('?page=4');
    expect(window.location.hash).toBe('#notes');
    expect(window.history.state).toEqual(historyState);
});
