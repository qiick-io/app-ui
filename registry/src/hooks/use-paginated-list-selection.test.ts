import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { usePaginatedListSelection } from '@/hooks/use-paginated-list-selection';
import { recordIdToSelectionKey } from '@/lib/paginated-list-selection';

describe('usePaginatedListSelection', () => {
    it('clears cross-page selection as soon as the list scope changes', () => {
        const { result, rerender } = renderHook(
            ({ listScopeKey }) =>
                usePaginatedListSelection({
                    listScopeKey,
                    rowIdsOnPage: ['row-a'],
                    recordIdsOnPage: ['row-a'],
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

    it('preserves numeric record ids as numbers', () => {
        const recordIdsOnPage = [7, 99];
        const rowIdsOnPage = recordIdsOnPage.map(recordIdToSelectionKey);

        const { result } = renderHook(() =>
            usePaginatedListSelection({
                listScopeKey: 'scope',
                rowIdsOnPage,
                recordIdsOnPage,
            }),
        );

        act(() => {
            result.current.onRowSelectionChange({ '7': true });
        });

        expect(result.current.selectedRecordIds).toEqual([7]);
    });

    it('preserves digit-only string record ids as strings', () => {
        const recordIdsOnPage = ['007', '42'];
        const rowIdsOnPage = recordIdsOnPage.map(recordIdToSelectionKey);

        const { result } = renderHook(() =>
            usePaginatedListSelection({
                listScopeKey: 'scope',
                rowIdsOnPage,
                recordIdsOnPage,
            }),
        );

        act(() => {
            result.current.onRowSelectionChange({ '007': true, '42': true });
        });

        expect(new Set(result.current.selectedRecordIds)).toEqual(
            new Set(['007', '42']),
        );
    });
});
