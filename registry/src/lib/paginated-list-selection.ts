import type { RowSelectionState } from '@tanstack/react-table';
import type { RecordId } from '@/lib/record-id';

/**
 * Pure helpers for server-paginated list selection: the selection bar count
 * spans pages, while the table header's select-all still covers only the
 * current page (fleet rule paginated-list-selection).
 */

/**
 * Build TanStack row selection for the visible page from the cross-page set.
 *
 * @param rowIdsOnPage - Stable ids of rows on the current page (`getRowId`).
 * @param selectedIds - Selected record ids across the whole list scope.
 */
export function rowSelectionStateFromSelectedIds(
    rowIdsOnPage: readonly string[],
    selectedIds: ReadonlySet<string>,
): RowSelectionState {
    const rowSelection: RowSelectionState = {};

    for (const rowId of rowIdsOnPage) {
        if (selectedIds.has(rowId)) {
            rowSelection[rowId] = true;
        }
    }

    return rowSelection;
}

/**
 * Merge a page-level selection change into the cross-page id set.
 *
 * @param previousSelectedIds - Selection before this page update.
 * @param rowIdsOnPage - Stable ids of rows on the current page.
 * @param pageRowSelection - New selection state from TanStack for this page only.
 */
export function mergePageRowSelection(
    previousSelectedIds: ReadonlySet<string>,
    rowIdsOnPage: readonly string[],
    pageRowSelection: RowSelectionState,
): Set<string> {
    const nextSelectedIds = new Set(previousSelectedIds);

    for (const rowId of rowIdsOnPage) {
        nextSelectedIds.delete(rowId);
    }

    for (const [rowId, isSelected] of Object.entries(pageRowSelection)) {
        if (isSelected) {
            nextSelectedIds.add(rowId);
        }
    }

    return nextSelectedIds;
}

/**
 * Type-distinct TanStack row key for a record id (`number:7` vs `string:7`).
 * Pass the same value to `DataTable` `getRowId`.
 */
export function recordIdToSelectionKey(recordId: RecordId): string {
    if (typeof recordId === 'number') {
        return `number:${recordId}`;
    }

    return `string:${recordId}`;
}
