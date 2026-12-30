import type { ColumnDef, RowSelectionState } from '@tanstack/react-table';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18n from 'i18next';
import { useState } from 'react';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import {
    DataTable,
    dataTableSelectColumn,
} from '@/components/admin/data-table';
import en from '../../../locales/en.json';

const record = { id: 'incident', name: 'Failed backup' };
const actionLabel = 'Dismiss';

function renderTable(onRowClick?: (row: typeof record) => void) {
    const columns: ColumnDef<typeof record>[] = [
        { accessorKey: 'name', header: 'Name' },
        {
            id: 'actions',
            header: 'Actions',
            meta: { isRowClickIgnored: true },
            cell: () => <button type="button">{actionLabel}</button>,
        },
    ];

    render(
        <DataTable
            columns={columns}
            data={[record]}
            getRowId={(row) => row.id}
            onRowClick={onRowClick}
        />,
    );

    return screen.getByRole('row', { name: /Failed backup/ });
}

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { translation: en } },
        interpolation: { escapeValue: false },
    });
});

afterEach(cleanup);

it('skips TablePanel when embedded in CardTableScroll', () => {
    const columns: ColumnDef<typeof record>[] = [
        { accessorKey: 'name', header: 'Name' },
    ];

    const { container } = render(
        <DataTable
            columns={columns}
            data={[record]}
            getRowId={(row) => row.id}
            isEmbedded
        />,
    );

    expect(
        container.querySelector('[data-slot="data-table-embedded"]'),
    ).toBeTruthy();
    expect(
        container.querySelector('[data-slot="table-panel-scroll"]'),
    ).toBeNull();
});

it('opens a focusable row by click, Enter and Space', () => {
    const openRecord = vi.fn();
    const row = renderTable(openRecord);

    expect(row.tabIndex).toBe(0);
    row.focus();
    expect(document.activeElement).toBe(row);
    expect(screen.getByRole('row', { description: en.a11y.openTableRow })).toBe(
        row,
    );
    expect(screen.getByRole('cell', { name: record.name })).toBeTruthy();

    fireEvent.click(screen.getByRole('cell', { name: record.name }));
    fireEvent.keyDown(row, { key: 'Enter' });
    expect(openRecord.mock.calls).toEqual([[record], [record]]);

    expect(fireEvent.keyDown(row, { key: ' ' })).toBe(false);
    expect(openRecord).toHaveBeenCalledTimes(2);
    fireEvent.keyUp(row, { key: ' ' });
    expect(openRecord).toHaveBeenLastCalledWith(record);
    expect(openRecord).toHaveBeenCalledTimes(3);
});

it('ignores repeated Enter, an unpaired Space release, and Space after blur', () => {
    const openRecord = vi.fn();
    const row = renderTable(openRecord);
    row.focus();

    fireEvent.keyDown(row, { key: 'Enter' });
    fireEvent.keyDown(row, { key: 'Enter', repeat: true });
    fireEvent.keyUp(row, { key: ' ' });
    fireEvent.keyDown(row, { key: ' ' });
    row.blur();
    row.focus();
    fireEvent.keyUp(row, { key: ' ' });

    expect(openRecord).toHaveBeenCalledTimes(1);
});

it('leaves clicks and key presses in an action cell to its own control', () => {
    const openRecord = vi.fn();
    renderTable(openRecord);
    const action = screen.getByRole('button', { name: actionLabel });
    action.focus();

    expect(fireEvent.keyDown(action, { key: ' ' })).toBe(true);
    fireEvent.keyUp(action, { key: ' ' });
    fireEvent.keyDown(action, { key: 'Enter' });
    fireEvent.click(action);

    expect(openRecord).not.toHaveBeenCalled();
});

it('keeps non-actionable rows out of the tab order', () => {
    expect(renderTable().getAttribute('tabindex')).toBeNull();
});

it('opens a child list via its native row link and leaves other controls independent', () => {
    const openChildren = vi.fn();
    const editRecord = vi.fn();
    const editLabel = 'Edit';
    const columns: ColumnDef<typeof record>[] = [
        {
            accessorKey: 'name',
            header: 'Name',
            cell: () => (
                <a
                    href="/tasks/incident/children"
                    data-row-primary-action
                    onClick={(event) => {
                        event.preventDefault();
                        openChildren();
                    }}
                >
                    {record.name}
                </a>
            ),
        },
        { id: 'owner', header: 'Owner', cell: () => 'Ada' },
        {
            id: 'actions',
            header: 'Actions',
            meta: { isRowClickIgnored: true },
            cell: () => (
                <button type="button" onClick={editRecord}>
                    {editLabel}
                </button>
            ),
        },
    ];

    render(
        <DataTable
            columns={columns}
            data={[record]}
            getRowId={(row) => row.id}
        />,
    );

    const link = screen.getByRole('link', { name: record.name });
    const row = screen.getByRole('row', { name: /Failed backup/ });
    const owner = screen.getByRole('cell', { name: 'Ada' });

    expect(row.hasAttribute('tabindex')).toBe(false);
    expect(link.getAttribute('href')).toBe('/tasks/incident/children');
    link.focus();
    expect(document.activeElement).toBe(link);
    fireEvent.click(link);
    fireEvent.click(owner);
    fireEvent.click(owner, { metaKey: true });
    fireEvent.click(screen.getByRole('button', { name: editLabel }));

    expect(openChildren).toHaveBeenCalledTimes(2);
    expect(editRecord).toHaveBeenCalledOnce();
});

it('pins columns with sticky offsets and keeps the cell order', () => {
    const columns: ColumnDef<typeof record>[] = [
        { id: 'select', size: 40, header: 'Select', cell: () => null },
        { accessorKey: 'name', header: 'Name' },
        { id: 'owner', header: 'Owner', cell: () => 'Ada' },
        { id: 'actions', size: 72, header: 'Actions', cell: () => null },
    ];

    render(
        <DataTable
            columns={columns}
            data={[record]}
            getRowId={(row) => row.id}
            columnPinning={{ left: ['select', 'name'], right: ['actions'] }}
        />,
    );

    const headers = screen.getAllByRole('columnheader');
    expect(headers.map((header) => header.textContent)).toEqual([
        'Select',
        'Name',
        'Owner',
        'Actions',
    ]);
    expect(headers[0].dataset.pinned).toBe('left');
    expect(headers[0].dataset.pinnedEdge).toBeUndefined();
    // Non-edge left pins render at exactly `size`, so the next sticky offset has no gap.
    expect(headers[0].style.width).toBe('40px');
    expect(headers[0].style.minWidth).toBe('40px');
    expect(headers[0].style.maxWidth).toBe('40px');
    expect(headers[1].style.left).toBe('40px');
    expect(headers[1].dataset.pinnedEdge).toBe('');
    expect(headers[1].style.maxWidth).toMatch(/50cqw/);
    expect(headers[1].style.maxWidth).toMatch(/72px/);
    expect(headers[1].style.maxWidth).toMatch(/32rem/);
    expect(headers[2].dataset.pinned).toBeUndefined();
    expect(headers[3].dataset.pinned).toBe('right');
    expect(headers[3].style.right).toBe('0px');
    expect(screen.getByRole('cell', { name: record.name }).dataset.pinned).toBe(
        'left',
    );
    expect(screen.getByRole('cell', { name: record.name }).style.width).toBe(
        '',
    );
});

it('marks sortable headers with aria-sort and leaves the others without it', () => {
    const columns: ColumnDef<typeof record>[] = [
        { accessorKey: 'name', header: 'Name', enableSorting: true },
        { id: 'owner', header: 'Owner', cell: () => 'Ada' },
    ];

    const { rerender } = render(
        <DataTable
            columns={columns}
            data={[record]}
            getRowId={(row) => row.id}
            sort={{ id: 'name', direction: 'desc' }}
            onSortChange={() => undefined}
        />,
    );
    const [name, owner] = screen.getAllByRole('columnheader');

    expect(name.getAttribute('aria-sort')).toBe('descending');
    expect(owner.hasAttribute('aria-sort')).toBe(false);

    rerender(
        <DataTable
            columns={columns}
            data={[record]}
            getRowId={(row) => row.id}
            sort={{ id: 'name', direction: 'asc' }}
            onSortChange={() => undefined}
        />,
    );

    expect(
        screen.getAllByRole('columnheader')[0].getAttribute('aria-sort'),
    ).toBe('ascending');

    rerender(
        <DataTable
            columns={columns}
            data={[record]}
            getRowId={(row) => row.id}
            onSortChange={() => undefined}
        />,
    );

    expect(
        screen.getAllByRole('columnheader')[0].getAttribute('aria-sort'),
    ).toBe('none');
});

it('keeps table headers and renders skeletons instead of the empty result during the initial request', () => {
    const columns: ColumnDef<typeof record>[] = [
        { accessorKey: 'name', header: 'Name' },
    ];
    const { container, rerender } = render(
        <DataTable
            columns={columns}
            data={[]}
            getRowId={(row) => row.id}
            isLoading
        />,
    );

    expect(screen.getByRole('columnheader', { name: 'Name' })).toBeTruthy();
    expect(screen.getByRole('table').getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('status').textContent).toBe(en.common.loadingTable);
    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
        4,
    );
    expect(screen.queryByText(en.common.noResults)).toBeNull();

    rerender(
        <DataTable
            columns={columns}
            data={[record]}
            getRowId={(row) => row.id}
            isLoading
        />,
    );
    expect(screen.getByRole('row', { name: record.name })).toBeTruthy();
    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
        0,
    );

    rerender(
        <DataTable columns={columns} data={[]} getRowId={(row) => row.id} />,
    );
    expect(screen.getByRole('table').getAttribute('aria-busy')).toBe('false');
    expect(screen.getByText(en.common.noResults)).toBeTruthy();
});

type RecordRow = { name: string; isSelectable: boolean };

it('pins the selection column before Name and selects only eligible rows on the page', () => {
    function SelectableTable() {
        const [selection, setSelection] = useState<RowSelectionState>({});

        return (
            <DataTable
                isEmbedded
                data={[
                    { name: 'Editable', isSelectable: true },
                    { name: 'Read only', isSelectable: false },
                ]}
                columns={[
                    dataTableSelectColumn<RecordRow>({
                        selectAllLabel: 'Select all',
                        getRowLabel: (row) => row.name,
                    }),
                    { header: 'Name', accessorKey: 'name' },
                ]}
                getRowId={(row) => row.name}
                canSelectRow={(row) => row.isSelectable}
                rowSelection={selection}
                onRowSelectionChange={setSelection}
            />
        );
    }

    render(<SelectableTable />);
    const selectAll = screen.getByRole('checkbox', { name: 'Select all' });
    const blocked = screen.getByRole('checkbox', { name: 'Read only' });
    expect(selectAll.closest('th')?.cellIndex).toBe(0);
    expect(blocked.hasAttribute('disabled')).toBe(true);

    fireEvent.click(selectAll);
    expect(
        screen.getByRole('checkbox', { name: 'Select all', checked: true }),
    ).toBeTruthy();
    expect(
        screen.getByRole('checkbox', { name: 'Editable', checked: true }),
    ).toBeTruthy();
    expect(
        screen.getByRole('checkbox', { name: 'Read only', checked: false }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Editable' }));
    expect(
        screen.getByRole('checkbox', { name: 'Select all', checked: false }),
    ).toBeTruthy();
});
