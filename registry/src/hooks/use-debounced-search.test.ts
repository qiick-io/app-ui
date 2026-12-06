import { act, renderHook } from '@testing-library/react';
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

    it('commits an empty query immediately and waits for the minimum length', () => {
        const onCommit = vi.fn();
        const { result } = renderHook(() => useDebouncedSearch(onCommit));

        expect(onCommit).toHaveBeenCalledWith('');

        act(() => {
            result.current.setSearch('a');
        });

        act(() => {
            vi.advanceTimersByTime(LIST_SEARCH_DEBOUNCE_MILLISECONDS);
        });

        expect(onCommit).toHaveBeenCalledTimes(1);

        act(() => {
            result.current.setSearch('ab');
        });

        act(() => {
            vi.advanceTimersByTime(LIST_SEARCH_DEBOUNCE_MILLISECONDS - 1);
        });

        expect(onCommit).toHaveBeenCalledTimes(1);

        act(() => {
            vi.advanceTimersByTime(1);
        });

        expect(onCommit).toHaveBeenLastCalledWith('ab');
        expect(LIST_SEARCH_MIN_LENGTH).toBe(2);
    });

    it('resets the committed search as soon as the field is cleared', () => {
        const onCommit = vi.fn();
        const { result } = renderHook(() => useDebouncedSearch(onCommit));

        act(() => {
            result.current.setSearch('users');
        });

        act(() => {
            vi.advanceTimersByTime(LIST_SEARCH_DEBOUNCE_MILLISECONDS);
        });

        expect(onCommit).toHaveBeenLastCalledWith('users');

        act(() => {
            result.current.setSearch('');
        });

        expect(onCommit).toHaveBeenLastCalledWith('');
    });
});
