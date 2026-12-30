import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { usePaginatedListSelection } from '@/hooks/use-paginated-list-selection';

/**
 * Cross-page selection: toggle ids on a mocked page and clear when scope changes.
 */
export default function PaginatedListSelectionDemo() {
    const [listScopeKey, setListScopeKey] = useState('filters=a');
    const recordIdsOnPage = ['row-1', 'row-2', 'row-3'];
    const rowIdsOnPage = [...recordIdsOnPage];

    const {
        selectedIds,
        selectedCount,
        rowSelection,
        onRowSelectionChange,
        clearSelection,
    } = usePaginatedListSelection({
        listScopeKey,
        rowIdsOnPage,
        recordIdsOnPage,
    });

    return (
        <div className="max-w-md space-y-4">
            <p>
                Selected across pages: <strong>{selectedCount}</strong> (
                {[...selectedIds].join(', ') || 'none'})
            </p>
            <div className="flex flex-wrap gap-2">
                {rowIdsOnPage.map((rowId) => (
                    <Button
                        key={rowId}
                        type="button"
                        variant={rowSelection[rowId] ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => {
                            const next = { ...rowSelection };

                            if (next[rowId]) {
                                delete next[rowId];
                            } else {
                                next[rowId] = true;
                            }

                            onRowSelectionChange(next);
                        }}
                    >
                        {rowId}
                    </Button>
                ))}
            </div>
            <div className="flex flex-wrap gap-2">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={clearSelection}
                >
                    Clear selection
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                        setListScopeKey((previous) =>
                            previous === 'filters=a'
                                ? 'filters=b'
                                : 'filters=a',
                        )
                    }
                >
                    Change list scope (clears selection)
                </Button>
            </div>
        </div>
    );
}
