import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    LIST_SEARCH_DEBOUNCE_MILLISECONDS,
    LIST_SEARCH_MIN_LENGTH,
    useDebouncedSearch,
} from '@/hooks/use-debounced-search';

describe('useDebouncedSearch', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('does not commit the seeded URL search on mount', () => {
        const onCommit = vi.fn();
        const { result } = renderHook(() =>
            useDebouncedSearch(onCommit, { initialSearch: 'users' }),
        );

        expect(result.current.search).toBe('users');
        expect(onCommit).not.toHaveBeenCalled();
    });

    it('does not commit the seeded URL search under StrictMode remount', () => {
        const onCommit = vi.fn();
        const { result } = renderHook(
            () => useDebouncedSearch(onCommit, { initialSearch: 'users' }),
            { wrapper: StrictMode },
        );

        act(() => {
            vi.advanceTimersByTime(LIST_SEARCH_DEBOUNCE_MILLISECONDS);
        });

        expect(result.current.search).toBe('users');
        expect(onCommit).not.toHaveBeenCalled();
    });

    it('resyncs the field when initialSearch changes without a remount', () => {
        const onCommit = vi.fn();
        const { result, rerender } = renderHook(
            ({ initialSearch }) =>
                useDebouncedSearch(onCommit, { initialSearch }),
            { initialProps: { initialSearch: 'users' } },
        );

        rerender({ initialSearch: 'projects' });

        expect(result.current.search).toBe('projects');

        act(() => {
            vi.advanceTimersByTime(LIST_SEARCH_DEBOUNCE_MILLISECONDS);
        });

        expect(onCommit).not.toHaveBeenCalled();
    });

    it('cancels a pending edit when Back restores a different URL search', () => {
        const onCommit = vi.fn();
        const { result, rerender } = renderHook(
            ({ initialSearch }) =>
                useDebouncedSearch(onCommit, { initialSearch }),
            { initialProps: { initialSearch: 'previous' } },
        );

        act(() => {
            result.current.setSearch('pending');
        });

        expect(result.current.search).toBe('pending');

        rerender({ initialSearch: 'previous-restored' });

        expect(result.current.search).toBe('previous-restored');

        act(() => {
            vi.advanceTimersByTime(LIST_SEARCH_DEBOUNCE_MILLISECONDS);
        });

        expect(onCommit).not.toHaveBeenCalled();
    });

    it('cancels a pending commit when Back restores the same text as the draft', () => {
        const onCommit = vi.fn();
        const { result, rerender } = renderHook(
            ({ initialSearch }) =>
                useDebouncedSearch(onCommit, { initialSearch }),
            { initialProps: { initialSearch: 'current' } },
        );

        act(() => {
            result.current.setSearch('previous');
        });

        expect(result.current.search).toBe('previous');

        // Restored query equals the draft; the displayed value does not change,
        // but the pending timer must still be cleared so it cannot replace history.
        rerender({ initialSearch: 'previous' });

        expect(result.current.search).toBe('previous');

        act(() => {
            vi.advanceTimersByTime(LIST_SEARCH_DEBOUNCE_MILLISECONDS);
        });

        expect(onCommit).not.toHaveBeenCalled();
    });

    it('commits an empty query immediately and waits for the minimum length', () => {
        const onCommit = vi.fn();
        const { result } = renderHook(() => useDebouncedSearch(onCommit));

        expect(onCommit).not.toHaveBeenCalled();

        act(() => {
            result.current.setSearch('a');
        });

        act(() => {
            vi.advanceTimersByTime(LIST_SEARCH_DEBOUNCE_MILLISECONDS);
        });

        expect(onCommit).not.toHaveBeenCalled();

        act(() => {
            result.current.setSearch('ab');
        });

        act(() => {
            vi.advanceTimersByTime(LIST_SEARCH_DEBOUNCE_MILLISECONDS - 1);
        });

        expect(onCommit).not.toHaveBeenCalled();

        act(() => {
            vi.advanceTimersByTime(1);
        });

        expect(onCommit).toHaveBeenCalledTimes(1);
        expect(onCommit.mock.calls[0]?.[0]).toBe('ab');
        expect(onCommit.mock.calls[0]?.[1]).toBeInstanceOf(AbortSignal);
        expect(LIST_SEARCH_MIN_LENGTH).toBe(2);
    });

    it('aborts the previous signal when typing resumes or the field clears', () => {
        const onCommit = vi.fn();
        const { result } = renderHook(() => useDebouncedSearch(onCommit));

        act(() => {
            result.current.setSearch('users');
        });

        act(() => {
            vi.advanceTimersByTime(LIST_SEARCH_DEBOUNCE_MILLISECONDS);
        });

        const firstSignal = onCommit.mock.calls[0]?.[1] as AbortSignal;
        expect(firstSignal.aborted).toBe(false);

        act(() => {
            result.current.setSearch('user');
        });

        expect(firstSignal.aborted).toBe(true);

        act(() => {
            result.current.setSearch('');
        });

        expect(onCommit).toHaveBeenLastCalledWith('', expect.any(AbortSignal));
    });

    it('aborts the active signal on unmount', () => {
        const onCommit = vi.fn();
        const { result, unmount } = renderHook(() =>
            useDebouncedSearch(onCommit),
        );

        act(() => {
            result.current.setSearch('ab');
        });

        act(() => {
            vi.advanceTimersByTime(LIST_SEARCH_DEBOUNCE_MILLISECONDS);
        });

        const signal = onCommit.mock.calls[0]?.[1] as AbortSignal;
        unmount();
        expect(signal.aborted).toBe(true);
    });
});
