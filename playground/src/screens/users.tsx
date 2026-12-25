import type { ColumnDef } from '@tanstack/react-table';
import type { RowSelectionState } from '@tanstack/react-table';
import { Pencil, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import {
    DataTable,
    DataTableRowActions,
    dataTableSelectColumn,
} from '@/components/admin/data-table';
import type { DataTableSort } from '@/components/admin/data-table';
import { DataTableColumnHeader } from '@/components/admin/data-table-column-header';
import { FilterBar } from '@/components/admin/filter-bar';
import { HeaderIconButton } from '@/components/admin/header-icon-button';
import { UserAvatar } from '@/components/admin/user-avatar';
import { PageLayout } from '@/components/layout/page-layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DemoShell } from './demo-shell';

const FIRST_NAMES = [
    'Lars',
    'Giulia',
    'Carolina',
    'Billie',
    'Jessi',
    'Gunnar',
    'Xavier',
    'Maynard',
    'Eve',
    'Rodrigo',
    'Adriel',
    'Wade',
    'Alice',
    'Woodrow',
    'Curt',
    'Maeve',
    'Dana',
    'Candace',
    'Anna',
    'Karianne',
];
const LAST_NAMES = [
    'Holm',
    'Ferri',
    'Bogan',
    'Lemke',
    'Schinner',
    'Heller',
    'Tromp',
    'Muller',
    'Rautzer',
    'Frami',
    'Bruen',
    'Dubuque',
    'Hills',
    'Stark',
    'Koss',
    "O'Reilly",
    'Cole',
    'Kihn',
    'Lynch',
    'Feil',
];
const ROLES = [
    'super-admin',
    'editor',
    'author',
    'reader',
    'admin',
    'reviewer',
];

type DemoUser = {
    id: number;
    name: string;
    email: string;
    role: string;
    isActive: boolean;
};

const USERS: DemoUser[] = FIRST_NAMES.map((first, index) => ({
    id: index + 1,
    name: `${first} ${LAST_NAMES[index]}`,
    email: `${first.toLowerCase()}.${LAST_NAMES[index].toLowerCase().replace("'", '')}@example.com`,
    role: ROLES[index % ROLES.length],
    isActive: index !== 11,
}));

const PAGINATION = {
    current_page: 1,
    last_page: 4,
    per_page: 20,
    total: 67,
    links: [
        { url: null, label: '&laquo; Previous', active: false },
        { url: '#/users', label: '1', active: true },
        { url: '#/users', label: '2', active: false },
        { url: '#/users', label: '3', active: false },
        { url: '#/users', label: '4', active: false },
        { url: '#/users', label: 'Next &raquo;', active: false },
    ],
};

const COLUMNS: ColumnDef<DemoUser>[] = [
    dataTableSelectColumn<DemoUser>({
        selectAllLabel: 'Select all',
        getRowLabel: (user) => `Select ${user.name}`,
    }),
    {
        accessorKey: 'name',
        enableSorting: true,
        meta: { cellClassName: 'font-medium' },
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="Name" />
        ),
        cell: ({ row }) => (
            <span className="inline-flex items-center gap-2">
                <UserAvatar
                    userId={row.original.id}
                    name={row.original.name}
                    isOnline={row.original.id % 3 === 0}
                />
                {row.original.name}
            </span>
        ),
    },
    {
        accessorKey: 'email',
        enableSorting: true,
        meta: { cellClassName: 'text-muted-foreground' },
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="Email" />
        ),
    },
    {
        id: 'roles',
        header: 'Roles',
        cell: ({ row }) => (
            <Badge variant="secondary">{row.original.role}</Badge>
        ),
    },
    {
        id: 'status',
        header: 'Status',
        cell: ({ row }) => (
            <Badge variant={row.original.isActive ? 'success' : 'muted'}>
                {row.original.isActive ? 'Active' : 'Inactive'}
            </Badge>
        ),
    },
    {
        id: 'actions',
        size: 72,
        header: 'Actions',
        meta: {
            headerClassName: 'w-[1%] text-right',
            cellClassName: 'text-right',
            isRowClickIgnored: true,
        },
        // Row actions: ghost icon buttons shown on row hover or focus, delete last in the destructive colour.
        cell: ({ row }) => (
            <DataTableRowActions label="Actions">
                <HeaderIconButton
                    size="icon-sm"
                    label={`Edit ${row.original.name}`}
                >
                    <Pencil className="size-3.5" />
                </HeaderIconButton>
                <HeaderIconButton
                    size="icon-sm"
                    className="text-destructive hover:text-destructive"
                    label={`Delete ${row.original.name}`}
                >
                    <Trash2 className="size-3.5" />
                </HeaderIconButton>
            </DataTableRowActions>
        ),
    },
];

/** externa-core `/users` (pages/admin/users/index.tsx): the server-driven DataTable. */
export function UsersScreen() {
    const [search, setSearch] = useState('');
    const [listView, setListView] = useState('active');
    const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
    const [sort, setSort] = useState<DataTableSort>({
        id: 'name',
        direction: 'asc',
    });
    const selectedCount = Object.keys(rowSelection).length;
    // The server sorts in the apps; the playground sorts its fixed page.
    const rows = [...USERS].sort((first, second) => {
        const key = sort.id as 'name' | 'email';
        const order = first[key].localeCompare(second[key]);

        return sort.direction === 'asc' ? order : -order;
    });

    return (
        <DemoShell
            active="users"
            breadcrumbs={[{ title: 'Users', href: '#/users' }]}
            headerActions={
                <Button type="button">
                    <UserPlus className="size-4" />
                    New user
                </Button>
            }
        >
            <PageLayout
                filters={
                    <FilterBar
                        search={search}
                        onSearchChange={setSearch}
                        searchPlaceholder="Search users…"
                        filters={[
                            {
                                key: 'status',
                                label: 'Status',
                                type: 'select',
                                defaultValue: 'active',
                                options: [
                                    { value: 'active', label: 'Active users' },
                                    { value: 'trashed', label: 'Trash' },
                                ],
                            },
                        ]}
                        values={{ status: listView }}
                        onValuesChange={(values) =>
                            setListView(
                                values.status === 'trashed'
                                    ? 'trashed'
                                    : 'active',
                            )
                        }
                        selectedCount={selectedCount}
                        onClearSelection={() => setRowSelection({})}
                        bulkActions={[
                            {
                                id: 'delete',
                                label: 'Delete',
                                icon: Trash2,
                                onSelect: () => undefined,
                                isDestructive: true,
                            },
                        ]}
                    />
                }
            >
                <DataTable
                    columns={COLUMNS}
                    data={rows}
                    getRowId={(user) => String(user.id)}
                    sort={sort}
                    onSortChange={setSort}
                    rowSelection={rowSelection}
                    onRowSelectionChange={setRowSelection}
                    pagination={PAGINATION}
                    onRowClick={() => undefined}
                    columnPinning={{
                        left: ['select', 'name'],
                        right: ['actions'],
                    }}
                />
            </PageLayout>
        </DemoShell>
    );
}
