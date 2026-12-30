import type { OnChangeFn, RowSelectionState } from '@tanstack/react-table';
import { useCallback, useMemo, useState } from 'react';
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
    /**
     * Original record ids for the current page, same order as `rowIdsOnPage`
     * (`recordIdToSelectionKey(id)` must match the parallel row key).
     */
    recordIdsOnPage: readonly RecordId[];
};

type UsePaginatedListSelectionResult = {
    /** Selected row keys (TanStack / {@link recordIdToSelectionKey}) across pages. */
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
    recordIdsOnPage,
}: UsePaginatedListSelectionOptions): UsePaginatedListSelectionResult {
    const [trackedListScopeKey, setTrackedListScopeKey] =
        useState(listScopeKey);
    const [selectedRecordIdsByRowKey, setSelectedRecordIdsByRowKey] = useState<
        Map<string, RecordId>
    >(() => new Map());

    if (trackedListScopeKey !== listScopeKey) {
        setTrackedListScopeKey(listScopeKey);
        setSelectedRecordIdsByRowKey(new Map());
    }

    const selectedIds = useMemo(
        () => new Set(selectedRecordIdsByRowKey.keys()),
        [selectedRecordIdsByRowKey],
    );

    const recordIdByRowKeyOnPage = useMemo(() => {
        const recordIdByRowKey = new Map<string, RecordId>();

        rowIdsOnPage.forEach((rowKey, rowIndex) => {
            recordIdByRowKey.set(rowKey, recordIdsOnPage[rowIndex]);
        });

        return recordIdByRowKey;
    }, [rowIdsOnPage, recordIdsOnPage]);

    const rowSelection = useMemo(
        () => rowSelectionStateFromSelectedIds(rowIdsOnPage, selectedIds),
        [rowIdsOnPage, selectedIds],
    );

    const onRowSelectionChange: OnChangeFn<RowSelectionState> = useCallback(
        (updater) => {
            setSelectedRecordIdsByRowKey((previousSelected) => {
                const previousRowKeys = new Set(previousSelected.keys());
                const pageRowSelection =
                    typeof updater === 'function'
                        ? updater(
                              rowSelectionStateFromSelectedIds(
                                  rowIdsOnPage,
                                  previousRowKeys,
                              ),
                          )
                        : updater;

                const nextRowKeys = mergePageRowSelection(
                    previousRowKeys,
                    rowIdsOnPage,
                    pageRowSelection,
                );

                const nextSelected = new Map<string, RecordId>();

                for (const rowKey of nextRowKeys) {
                    const recordIdFromPage = recordIdByRowKeyOnPage.get(rowKey);

                    if (recordIdFromPage !== undefined) {
                        nextSelected.set(rowKey, recordIdFromPage);
                    } else if (previousSelected.has(rowKey)) {
                        nextSelected.set(rowKey, previousSelected.get(rowKey)!);
                    }
                }

                return nextSelected;
            });
        },
        [recordIdByRowKeyOnPage, rowIdsOnPage],
    );

    const clearSelection = useCallback(() => {
        setSelectedRecordIdsByRowKey(new Map());
    }, []);

    const selectedRecordIds = useMemo(
        () => [...selectedRecordIdsByRowKey.values()],
        [selectedRecordIdsByRowKey],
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
