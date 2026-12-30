import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { usePaginatedListSelection } from '@/hooks/use-paginated-list-selection';

describe('usePaginatedListSelection', () => {
    it('clears cross-page selection as soon as the list scope changes', () => {
        const { result, rerender } = renderHook(
            ({ listScopeKey }) =>
                usePaginatedListSelection({
                    listScopeKey,
                    rowIdsOnPage: ['row-a'],
                }),
            { initialProps: { listScopeKey: 'filters=open' } },
        );

        act(() => {
            result.current.onRowSelectionChange({ 'row-a': true });
        });

        expect(result.current.selectedCount).toBe(1);

        rerender({ listScopeKey: 'filters=archived' });

        expect(result.current.selectedCount).toBe(0);
        expect(result.current.selectedIds.size).toBe(0);
    });

    it('keeps digit-only row ids as strings in selectedRecordIds', () => {
        const { result } = renderHook(() =>
            usePaginatedListSelection({
                listScopeKey: 'scope',
                rowIdsOnPage: ['42', '007'],
            }),
        );

        act(() => {
            result.current.onRowSelectionChange({ '42': true, '007': true });
        });

        expect(result.current.selectedRecordIds).toEqual(['42', '007']);
    });
});