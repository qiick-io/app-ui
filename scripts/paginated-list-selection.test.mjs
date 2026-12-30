import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
    mergePageRowSelection,
    recordIdToSelectionKey,
    rowSelectionStateFromSelectedIds,
} from '../registry/src/lib/paginated-list-selection.ts';

test('rowSelectionStateFromSelectedIds marks only ids on the page', () => {
    const selectedIds = new Set(['1', '2', '99']);

    assert.deepEqual(
        rowSelectionStateFromSelectedIds(['1', '3'], selectedIds),
        { 1: true },
    );
});

test('recordIdToSelectionKey prefixes by typeof so 7 and "7" differ', () => {
    assert.notEqual(recordIdToSelectionKey(7), recordIdToSelectionKey('7'));
    assert.equal(recordIdToSelectionKey(7), 'number:7');
    assert.equal(recordIdToSelectionKey('7'), 'string:7');
});

test('mergePageRowSelection replaces current page and keeps other pages', () => {
    const previous = new Set(['1', '2', '99']);
    const next = mergePageRowSelection(previous, ['2', '3'], {
        3: true,
    });

    assert.deepEqual([...next].sort(), ['1', '3', '99']);
});
