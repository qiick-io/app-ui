import type { OnChangeFn, RowSelectionState } from '@tanstack/react-table';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    mergePageRowSelection,
    rowSelectionStateFromSelectedIds,
} from '@/lib/paginated-list-selection';
import type { RecordId } from '@/lib/record-id';

type UsePaginatedListSelectionOptions = {
    /**
     * Fingerprint of everything that defines which rows belong in the list,
     * except `page` and `per_page`: search, filters, sort, view, trash segment, …
     * When it changes, the hook clears cross-page selection.
     */
    listScopeKey: string;
    /** Stable ids of rows on the current page (`getRowId`). */
    rowIdsOnPage: readonly string[];
};

type UsePaginatedListSelectionResult = {
    /** Selected record ids across pages within the current list scope. */
    selectedIds: ReadonlySet<string>;
    selectedCount: number;
    /** TanStack state for the current page only; pass to {@link DataTable}. */
    rowSelection: RowSelectionState;
    onRowSelectionChange: OnChangeFn<RowSelectionState>;
    clearSelection: () => void;
    /** All selected ids as {@link RecordId} values (string or number). */
    selectedRecordIds: RecordId[];
};

/**
 * Cross-page selection for server-paginated admin lists: keep selected ids when
 * the user changes page, show the total in the selection bar, clear when the
 * list scope changes. Pairs with {@link DataTable} and {@link DataTableToolbar}.
 */
export function usePaginatedListSelection({
    listScopeKey,
    rowIdsOnPage,
}: UsePaginatedListSelectionOptions): UsePaginatedListSelectionResult {
    const [selectedIds, setSelectedIds] = useState<Set<string>>(
        () => new Set(),
    );

    useEffect(() => {
        setSelectedIds(new Set());
    }, [listScopeKey]);

    const rowSelection = useMemo(
        () => rowSelectionStateFromSelectedIds(rowIdsOnPage, selectedIds),
        [rowIdsOnPage, selectedIds],
    );

    const onRowSelectionChange: OnChangeFn<RowSelectionState> = useCallback(
        (updater) => {
            setSelectedIds((previous) => {
                const pageRowSelection =
                    typeof updater === 'function'
                        ? updater(
                              rowSelectionStateFromSelectedIds(
                                  rowIdsOnPage,
                                  previous,
                              ),
                          )
                        : updater;

                return mergePageRowSelection(
                    previous,
                    rowIdsOnPage,
                    pageRowSelection,
                );
            });
        },
        [rowIdsOnPage],
    );

    const clearSelection = useCallback(() => {
        setSelectedIds(new Set());
    }, []);

    const selectedRecordIds = useMemo(
        () => [...selectedIds].map(parseRecordIdFromSelectionKey),
        [selectedIds],
    );

    return {
        selectedIds,
        selectedCount: selectedIds.size,
        rowSelection,
        onRowSelectionChange,
        clearSelection,
        selectedRecordIds,
    };
}

function parseRecordIdFromSelectionKey(selectionKey: string): RecordId {
    if (/^\d+$/.test(selectionKey)) {
        return Number(selectionKey);
    }

    return selectionKey;
}
