import { Bug, CheckCheck, Columns3, Trash2, UserX } from 'lucide-react';
import { useState } from 'react';
import type { DateRangeValue } from '@/components/admin/date-range-picker';
import { FilterBar, FilterBarNoResults } from '@/components/admin/filter-bar';
import { PageEmptyState } from '@/components/admin/page-empty-state';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { defaultFilterValues, filterValuesToParams } from '@/lib/filter-bar';
import type { FilterDefinition, FilterValues } from '@/lib/filter-bar';

const VIEWS = [
    { id: 'unresolved', label: 'Unresolved', href: '#', count: 14 },
    { id: 'mine', label: 'Assigned to me', href: '#', count: 3 },
    { id: 'new', label: 'New in 24h', href: '#', count: 5 },
];

/** One filter of every type, as a product declares them. */
const FILTERS: FilterDefinition[] = [
    {
        key: 'status',
        label: 'Status',
        type: 'select',
        defaultValue: 'open',
        options: [
            { value: 'open', label: 'Open' },
            { value: 'resolved', label: 'Resolved' },
            { value: 'ignored', label: 'Ignored' },
            { value: 'all', label: 'All' },
        ],
    },
    {
        key: 'assignee',
        label: 'Assignee',
        type: 'user',
        options: [
            { value: 'none', label: 'Unassigned', icon: UserX },
            { value: '1', label: 'Ada Lovelace' },
            { value: '2', label: 'Grace Hopper' },
            { value: '3', label: 'Margaret Hamilton' },
        ],
    },
    {
        key: 'environment',
        label: 'Environment',
        type: 'multiSelect',
        options: ['production', 'staging', 'local'].map((value) => ({
            value,
            label: value,
        })),
    },
    {
        key: 'mine',
        label: 'Assigned to me',
        type: 'boolean',
        param: 'assigned',
    },
    {
        key: 'release',
        label: 'Release',
        type: 'text',
        placeholder: 'v1.4.2',
    },
    { key: 'duration', label: 'Duration (ms)', type: 'numberRange', min: 0 },
    { key: 'firstSeen', label: 'First seen', type: 'dateRange' },
];

const PRESETS = [
    { value: '1h', label: 'Last hour' },
    { value: '6h', label: 'Last 6 hours' },
    { value: '24h', label: 'Last 24 hours' },
    { value: '7d', label: 'Last 7 days' },
    { value: '14d', label: 'Last 14 days' },
    { value: '30d', label: 'Last 30 days' },
];

const COLUMNS = ['Context', 'Environment', 'Assignee', 'Last seen'];

/** The list's state under the bar: the bar itself keeps its row in all three. */
type ListState = 'rows' | 'noResults' | 'firstUse';

/**
 * The filter bar with saved views, every filter type, the time range and a column menu. The
 * line under it shows the query string the page would visit; the toggle shows the two empty
 * states (docs/list-page.md, "Empty list").
 */
export default function FilterBarDemo() {
    const [search, setSearch] = useState('');
    const [values, setValues] = useState<FilterValues>(() => ({
        ...defaultFilterValues(FILTERS),
        assignee: ['1'],
        environment: ['production'],
        mine: true,
    }));
    const [range, setRange] = useState('24h');
    const [customRange, setCustomRange] = useState<DateRangeValue>({
        from: '',
        to: '',
    });
    const [visibleColumns, setVisibleColumns] = useState(COLUMNS);
    // The demo's views match only the untouched filters; any edit reads "Custom".
    const [isCustom, setIsCustom] = useState(true);
    const [listState, setListState] = useState<ListState>('rows');
    const query = new URLSearchParams(
        Object.entries(filterValuesToParams(FILTERS, values)).filter(
            (entry): entry is [string, string] => entry[1] !== null,
        ),
    ).toString();

    return (
        <div className="grid gap-4">
            <ToggleGroup
                type="single"
                variant="outline"
                value={listState}
                onValueChange={(next) => {
                    if (next) {
                        setListState(next as ListState);
                    }
                }}
                aria-label="List state"
                className="justify-self-start"
            >
                <ToggleGroupItem value="rows">Rows</ToggleGroupItem>
                <ToggleGroupItem value="noResults">No results</ToggleGroupItem>
                <ToggleGroupItem value="firstUse">First use</ToggleGroupItem>
            </ToggleGroup>
            <FilterBar
                isDisabled={listState === 'firstUse'}
                views={VIEWS}
                activeViewId={isCustom ? undefined : 'unresolved'}
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search exceptions…"
                filters={FILTERS}
                values={values}
                onValuesChange={(next) => {
                    setValues(next);
                    setIsCustom(true);
                }}
                timeRange={{
                    presets: PRESETS,
                    value: range,
                    defaultValue: '24h',
                    customRange,
                    onPresetChange: setRange,
                    onCustomRangeChange: (next) => {
                        setCustomRange(next);
                        setRange(next.from === '' ? '24h' : 'custom');
                    },
                    withTime: true,
                    max: new Date(),
                }}
                viewMenuActiveCount={COLUMNS.length - visibleColumns.length}
                viewMenu={
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                type="button"
                                variant="outline"
                                aria-disabled={
                                    listState === 'firstUse' || undefined
                                }
                            >
                                <Columns3 aria-hidden="true" />
                                Columns
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Columns</DropdownMenuLabel>
                            {COLUMNS.map((column) => (
                                <DropdownMenuCheckboxItem
                                    key={column}
                                    checked={visibleColumns.includes(column)}
                                    onCheckedChange={(isChecked) =>
                                        setVisibleColumns((current) =>
                                            isChecked
                                                ? [...current, column]
                                                : current.filter(
                                                      (item) => item !== column,
                                                  ),
                                        )
                                    }
                                >
                                    {column}
                                </DropdownMenuCheckboxItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                }
            />
            <FilterBar
                search=""
                onSearchChange={() => undefined}
                searchPlaceholder="Search exceptions…"
                selectedCount={3}
                onClearSelection={() => undefined}
                bulkActions={[
                    {
                        id: 'resolved',
                        label: 'Resolve',
                        icon: CheckCheck,
                        onSelect: () => undefined,
                    },
                    {
                        id: 'delete',
                        label: 'Delete',
                        icon: Trash2,
                        onSelect: () => undefined,
                        isDestructive: true,
                    },
                ]}
            />
            {listState === 'noResults' ? (
                <FilterBarNoResults
                    hasTimeRange
                    onClearAll={() => {
                        setValues(defaultFilterValues(FILTERS));
                        setSearch('');
                        setRange('24h');
                    }}
                />
            ) : null}
            {listState === 'firstUse' ? (
                <PageEmptyState
                    icon={Bug}
                    title="No exceptions yet"
                    description="Exceptions show up here once the project reports its first one."
                />
            ) : null}
            <code className="text-xs break-all text-muted-foreground">
                ?{query}
                {range === '24h' ? '' : `&range=${range}`}
            </code>
        </div>
    );
}
