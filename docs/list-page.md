# List page

Admin lists: Users, Groups, Roles, API keys, Activity log.

**Registry:** `data-table` (`DataTable`, `DataTableRowActions`, `DataTableColumnHeader`, `DataTableFacetedFilter`), `page-layout` (`TablePanel`, `TablePaginationFooter`), `filter-bar`, `paginated-list-selection`, `actions-overflow`, `user-avatar`, `table`, `checkbox`, `badge`, `select`, `toggle-group`, `page-empty-state`.

**App-ui examples:** the [users screen](../playground/src/screens/users.tsx) and [DataTable demo](../playground/src/demos/data-table.tsx) show how to compose the list, filter and pagination items.

A list people triage (issues, alerts, tickets) rather than browse: the optional [inbox list](optional/inbox-list.md) pattern adds saved views, a fixed filter order and the item beside the list.

A cell that holds several items (the largest tables, the packages blocking an upgrade): the optional [table cell details](optional/table-cell-details.md) pattern keeps it on one line and opens the full list in a popover.

## Filter bar

Every list page filters through **one compact filter bar**, the `filter-bar` item (`FilterBar`). Migrate older lists from `data-table-toolbar` to this item. No wrapping rows of buttons, no segmented control per filter, no second toolbar: a filter is a field in the bar's menu, whatever the product or the language.

Active and Trash are two scopes of the same list. Put a boolean field in **Filters** to switch between them.

```
[ 🔍 Search exceptions…              ][ Unresolved 9 ▾ ][ 🕒 Last 24 hours ][ ▥ Columns ][ ≡ Filters 3 ]   one row
Assignee: Ada Lovelace ×   Environment: production ×   Where: Request, Job ×   Clear all      only while filters are active
```

- **One row of controls in a fixed order**, set by the component (products cannot reorder it): the search on the left (the only element that grows), then, right-aligned, views dropdown (only when the product defines views) → time range (optional) → columns / view menu (optional) → **Filters, always last**. It never wraps. Every filter is a field of the Filters menu: no standalone filter controls (toggles, facets, segmented controls) beside it. The page's primary actions stay in the page header, never in the bar.
- The controls:
    - the **search**, on the left and growing to fill the row (`search`, `onSearchChange`): debounce **300 ms**, send to the server from **2 characters** (clearing the query resets immediately), seed from the URL `search` param via `@qiick/use-debounced-search` (`initialSearch`, skip the mount commit), and pass the hook’s `AbortSignal` into the visit/fetch so typing, clear and unmount cancel in-flight requests like the [command palette](command-palette.md). Do **not** highlight matches inside table cells;
    - the **saved views** dropdown (`views`, `activeViewId`): product-defined views (`FilterBarView`: label, `href`, count). The trigger shows the active view and its count ("Unresolved 9 ▾"); the menu lists every view with its count. When the filters match no view (edited by hand), it reads **Custom**;
    - **Filters** (outline, `ListFilter` icon, a badge with the active count): a popover with a searchable list of fields; picking a field opens its values (searchable), with Back to the field list. Every field that opens a list ends in a chevron (›); a `boolean` field is a checkbox item (`aria-checked`) with no chevron. A field shows its value right-aligned and muted **only while it filters**: a changed value ("Ada Lovelace"), or a default that filters, marked as such ("Open (default)"); otherwise nothing. The menu ends with **Clear all filters**, disabled while everything is at its default. Types: `select` (one of; `defaultValue` is never a chip), `multiSelect`, `user` (avatars), `boolean` (toggles from the field list), `text`, `numberRange`, `dateRange`. Options come with the definition or from `loadOptions(search)` for long lists;
    - **one time range dropdown** (`timeRange`): the product's presets (1h, 6h, 24h, 7d, 14d, 30d) and a **Custom range** with the calendar (`withTime` adds times). Never a segmented control of presets;
    - the **view menu** (`viewMenu`, optional), just before Filters: a `DropdownMenu` with a text label ("Columns") for columns or density. `viewMenuActiveCount` says how many of its settings differ from their defaults (hidden columns), counted on Filters once it moves there.
- **Sorting lives in the column headers** of a table (`DataTableColumnHeader`, clickable, `aria-sort` on the header cell). A separate sort control exists only for a grid or card view, and then it sits in the view menu. Never a standalone sort control in the row.
- **Text labels, never icon-only views or filters**: these controls have no universal icons, and a tooltip is not an accessible name on touch or for the keyboard (WCAG 2.5.3, 4.1.2).
- **Chips**: each active filter is a removable chip ("Assignee: Ada Lovelace ×") on its own line, only while there are any, followed by **Clear all**. Removing a chip puts the filter back to its default. **Clear all** and the menu's **Clear all filters** do the same thing: every filter, the search and the time range back to their defaults in **one visit** (`onClearAll`, built with `filterValuesToParams` on the defaults), the menu closed, focus on Filters, and "All filters cleared" announced (`role="status"`).
- **Narrow bars: priority+ overflow.** The bar measures itself (`ResizeObserver` on the bar, so a card counts too; no fixed breakpoints) and moves the control **next to Filters** into the Filters menu first, one at a time: the view menu, then the time range, then the views. Each keeps its whole UI in the menu: the views and the time range become fields ("Saved views" showing the active view or Custom, "Time range" showing the preset) that open their own step, and the view menu sits whole under the fields. When only search and Filters are left and still do not fit (the search needs 160px), the **search moves in too**: Filters then opens with the search field at the top, focused. A moved control comes back only with 24px to spare, so a bar on the edge never flickers, and nothing moves while the Filters menu is open.
- **The Filters badge** counts the active filters plus the moved controls' non-default values: a time range other than its `defaultValue`, the view menu's `viewMenuActiveCount`, a non-empty moved search. The saved view never counts: it is a preset of the filters, already counted.
- **Phones (< 640px viewport)**: Filters opens a **bottom sheet** with the same content (moved controls and every filter, same two steps), Clear all and Done; a 390px phone shows search and Filters. Nothing in the row scrolls sideways; the chips do.
- **Selection**: while rows are selected the row becomes the [selection bar](#selection-bar) (`selectedCount`, `onClearSelection`, `bulkActions`).
- Keyboard and screen readers: the field and value lists are `Command` listboxes (arrows, Enter, type to search); moved controls are named fields of the menu ("Saved views", "Time range") or keep their own labels (the search, the view menu); every step moves focus to its first control; when the focused control (or its open dropdown) moves into the menu, focus goes to Filters, never to the page; closing returns focus to Filters; chip remove buttons are named "Remove filter Assignee: Ada Lovelace"; the active count is announced on Filters. Strings come from the `filterBar.*` locale keys.

### Declaring filters and the URL

The product declares its filters once and keeps their values in the **query string**, so a filtered list survives reloads, links and Back:

```tsx
const FILTERS: FilterDefinition[] = [
    {
        key: 'status',
        label: t('exceptions.statusLabel'),
        type: 'select',
        defaultValue: 'open',
        options: STATUS_OPTIONS,
    },
    {
        key: 'assignee',
        label: t('assignee.column'),
        type: 'user',
        options: assigneeOptions,
    },
    {
        key: 'environment',
        label: t('exceptions.environment'),
        type: 'multiSelect',
        options: environmentOptions,
    },
];

const values = parseFilterValues(
    FILTERS,
    new URLSearchParams(window.location.search),
);
const visit = useFilterBarVisit({
    only: ['exceptionInbox'],
    onSuccess: () => setRowSelection({}),
});
const urlSearch =
    new URLSearchParams(window.location.search).get('search') ?? '';
const { search, setSearch } = useDebouncedSearch(
    (nextSearch, signal) => {
        // Pass the signal so typing again cancels the in-flight Inertia visit.
        visit({ search: nextSearch === '' ? null : nextSearch }, signal);
    },
    { initialSearch: urlSearch },
);

<FilterBar
    views={savedViews}
    activeViewId={activeSavedViewId}
    search={search}
    onSearchChange={setSearch}
    searchPlaceholder={t('exceptions.search')}
    filters={FILTERS}
    values={values}
    onValuesChange={(next) => visit(filterValuesToParams(FILTERS, next))}
    timeRange={{
        presets,
        value: range,
        defaultValue: '24h',
        customRange,
        onPresetChange,
        onCustomRangeChange,
        withTime: true,
    }}
/>;
```

- `lib/filter-bar.ts`: `parseFilterValues` / `filterValuesToParams` read and write the query (`param` overrides the key; lists as `a,b`; booleans as `1` or their `queryValue` (`assigned=me`); ranges as `from..to`; a filter at its default or unset is dropped, so the default list has a clean URL). The server validates the same parameters; the client never trusts them.
- `useFilterBarVisit({ only })`: an Inertia **partial reload** of the same page with the new query (page reset, `replace`, scroll and state kept); a change made while a visit is in flight builds on the pending query, so the debounced search never brings back a cleared filter. Pass the `AbortSignal` from `useDebouncedSearch` as the second argument so the previous visit is cancelled through Inertia's cancel token.

When replacing a local server-search hook, bind the input to the registry hook's `search` and `setSearch`. Seed `initialSearch` from the last applied URL query, and pass the commit signal through to the visit. This keeps pagination on mount and cancels pending edits when Back restores the query.

- The playground `filter-bar` demo has every filter type, saved views, the time range and a column menu, and prints the query it would visit.

`data-table-toolbar` (`DataTableToolbar`, the measured one-row toolbar of #298) is superseded by `FilterBar`: new list pages use the filter bar, and existing ones move to it when they are next touched. It stays in the registry until no app uses it.

Links that act as segments (the [inbox list](optional/inbox-list.md) saved views) take the outlined look from `toggleVariants({ variant: 'outline' })` with `data-state="on"`. The selected segment keeps its border.

## Empty list

**The filter bar never disappears**, and it keeps the same row in every state, so nothing jumps when data arrives or a filter changes. Never return an early page without the bar, and never drop a control because the list is empty: an exceptions list that hid everything but the time range on an empty "Last 24 hours" left the user unable to widen the range or switch views, and the bar jumped back when 7 days had data. Two empty states, told apart by the server (it knows whether any record exists at all):

```
no results    [ 🔍 Search…        ][ Unresolved 0 ▾ ][ 🕒 Last 24 hours ][ ≡ Filters ]   every control enabled
              ┌ 🔎 No results for these filters ─────────────────────────────────┐
              │ Change or clear the filters and the search, or widen the time range. │
              │ [ Clear all filters ]                                              │
              └────────────────────────────────────────────────────────────────────┘
first use     [ 🔍 Search…        ][ Unresolved 0 ▾ ][ 🕒 Last 24 hours ][ ≡ Filters ]   same row, aria-disabled
              ┌ 🐞 No exceptions yet · how to report the first one · docs ↗ ───────┐
```

1. **No results** (records exist, but none match the filters, the search or the time range): the bar as always, **every control enabled**, the chips shown. `FilterBarNoResults` replaces the table: `SearchX`, "No results for these filters", the title a live status, **Clear all filters** (the bar's `onClearAll`; leave it out while every filter is at its default), and, with `hasTimeRange`, the hint to widen the time range.
2. **First use** (the resource has never had a record): the same bar with `isDisabled`. Every control is `aria-disabled` (the search read-only), still focusable and announced, and none opens; give the `viewMenu` trigger `aria-disabled` too. No tooltip explains why: the onboarding empty state under it says it (`PageEmptyState` with the product's icon, copy, first action and docs link, see [empty states](empty-states.md)).

Both replace only the table (and its pagination); the page header and the bar stay where they are.

## Selection bar

When rows are selected the same row becomes the selection bar:

- **Left:** select-all checkbox (where the list has one), count ("3 selected") with a clear (X) button.
- **Then the bulk actions**, a list of `{ id, label, icon, onSelect, isDestructive, isDisabled }` that the bar renders: an icon and a label, `outline`, the most used first. An action that deletes or cannot be undone is `isDestructive` (`destructive-outline`) and comes last. Approve, reject, resolve and restore are all `outline`: the filled primary button belongs to the page header. The product's Ask AI control goes in `bulkAiAction`, written inline: one outlined control and nothing else. The bar announces the count in its live region. The dense file bar is the one exception to this bar: icon buttons with tooltips.

```tsx
bulkActions={[
    { id: 'approve', label: t('review.approve'), icon: Check, onSelect: approve },
    { id: 'reject', label: t('review.reject'), icon: X, onSelect: reject },
]}
```

- Sources: `FilterBar` with `selectedCount`, `onClearSelection`, `bulkActions`; `components/admin/files/files-selection-toolbar.tsx` (the bulk actions there are an `ActionsOverflow` with `iconOnly`, `className="justify-end"`, in a `flex-1` slot so it measures the free width). The playground `#/files` screen has it.

Three checks keep the bars the same: the type of `bulkActions` (`tsc`), registry drift on `filter-bar`, and standards drift check **F63** (`standards/scripts/check-selection-bars.mjs`) for bulk actions built from markup, anything but one AI control in `bulkAiAction`, hand-built bars and an `app-ui.overrides.json` entry for the bar. F63 warns until a product lists it in `conventions.adopted` and is enforced from 2027-03-01.

The table header checkbox from `dataTableSelectColumn` selects the current page and shows its indeterminate state when only some of that page's eligible rows are selected. Pass `canSelectRow` to disable selection for individual rows and leave them out of Select all. Clear selection when the list scope changes, such as Active to Trash or switching collections. Pagination alone may preserve selected record IDs.

### Items left out of a bulk action

One item that cannot be processed never stops the others. Process the rest, then show a warning `Alert` on the page that opens next, with one entry for each item left out:

- **Which item:** its title. When the title is hidden, its type, place and date ("Lesson for Acme from 24 Dec, text hidden").
- **Why,** in words that need no knowledge of the product's internals: "The record it came from was deleted", never "cannot be shown completely".
- **What to do next,** with a link to the page where the person can do it.

Say how many items were left out and that they are unchanged. When nothing could be processed, stay on the list, keep the selection and show the same entries.

### Selection across pages

Fleet rule **paginated-list-selection**:

- **Pagination alone** does not clear selection: selected record ids stay selected when the user changes page or page size.
- **`selectedCount`** in the toolbar is the total across pages, not only the visible rows.
- **List scope** changes (search, filters, sort, view segment such as active/trash, anything that would replace the result set except `page` / `per_page`) **clear** the selection.
- The header **select all** checkbox still toggles only **eligible rows on the current page** (`DataTable` / TanStack "page" selection).

**Registry:** `paginated-list-selection` (`usePaginatedListSelection`, `lib/paginated-list-selection.ts`).

Build a stable `listScopeKey` from every query param that defines the list except pagination. Pass current-page record ids and the matching TanStack row keys (`recordIdToSelectionKey`):

```tsx
import { recordIdToSelectionKey } from '@/lib/paginated-list-selection';

const listScopeKey = JSON.stringify({ search, filters, sort, listView });
const recordIdsOnPage = users.data.map((user) => user.id);
const rowIdsOnPage = recordIdsOnPage.map(recordIdToSelectionKey);
const {
    selectedCount,
    rowSelection,
    onRowSelectionChange,
    clearSelection,
    selectedRecordIds,
} = usePaginatedListSelection({ listScopeKey, rowIdsOnPage, recordIdsOnPage });
```

Wire `selectedCount`, `onClearSelection={clearSelection}`, `rowSelection` and `onRowSelectionChange` into the toolbar and `DataTable`. Bulk actions receive `selectedRecordIds` for the API payload.

## Overflow

Actions spill into a ⋯ menu **only when space runs out**, measured with `ResizeObserver`, never by counting items: the `actions-overflow` item (`ActionsOverflow`). Its `pinned` slot never spills. It needs the free width of its row: give it a `flex-1` slot, never a shrink-wrapped one such as `filtersRight`.

## Table

- `DataTable` (TanStack Table, the shadcn data-table pattern) inside its own `TablePanel` (its scroller takes `tabIndex={0}` while the content overflows, so the keyboard can scroll it), server-driven: sort, filter and paging are done by the server (`manual*`). The page owns the query (Inertia visits, URL params, `per_page`); the table reports `onSortChange` and `onRowSelectionChange` and renders the pagination footer. **Internally scrolling tables keep a sticky header:** on list pages `TablePanel` owns sticky `thead`; inside a card use `CardTableScroll` with `DataTable isEmbedded` (or plain `Table`), never nest `TablePanel` under `CardTableScroll` ([dashboard.md](dashboard.md#internally-scrolling-tables)).
- Columns are `ColumnDef`s. A sortable column has `accessorKey` and `enableSorting: true`, its id is the server sort field, and its header is `DataTableColumnHeader` (ascending / descending dropdown). Sortable and plain headers look the same (shadcn table head: normal case, `font-medium`, foreground, `text-sm`); only the sort icon tells them apart. `meta.headerClassName` / `meta.cellClassName` style a column; `meta.isRowClickIgnored` keeps clicks in a cell from opening the row.
- Facets (status, action, type) are `DataTableFacetedFilter` in the filter row: outline dashed trigger, selected values as badges, `Command` list in a `Popover`.
- First column: selection checkbox (`w-10`, `dataTableSelectColumn`) with a 24px hit area; a hand-built table passes `checkboxTargetClassName` to its checkboxes. Names: avatar (`UserAvatar` from `user-avatar`, with `isOnline` where presence is known) or icon + `font-medium` name; a slug or secondary id below or beside it in `font-mono text-xs text-muted-foreground` (one combined cell, not two columns).
- **One row height: 41px** in every admin table (24px content + `p-2` cells + the border), text-only tables included (the DataTable sets the minimum). Nothing in a cell may be taller than 24px: avatars in cells are `size="sm"` (`UserAvatar size="sm"`, group and member avatars too), row actions are `icon-sm`, long text stays on one line, truncated, with the full text in a `Tooltip`.
- Numbers right-aligned with `tabular-nums`.
- Status as `Badge` (`success` / `muted` / `warning` / `destructive`).
- Put row actions in the **last column** (`meta: { headerClassName: 'w-[1%] text-right', cellClassName: 'text-right', isRowClickIgnored: true }`). Use `DataTableRowActions` with the column label and keep its controls visible. Give frequent actions ghost `HeaderIconButton`s at `size="icon-sm"`, with tooltips and accessible names that identify the record. When a row has several commands, put rare and destructive actions in an always-visible row menu. Put deletion last and use the destructive token.

### Row navigation

- **Parent rows** open the next level down. A client opens its products and a collection opens its items, including an empty child list. Use a real link for the record name so it has a destination, takes focus and opens on Enter. Keep the table's row and cell semantics. Put **Edit** in the last column's row actions menu when the user can edit.
- In `DataTable`, add `data-row-primary-action` to that link and omit `onRowClick`. A pointer click on a non-interactive part of the row activates the same link. In a hand-built table, use the same attribute with `handleRowPrimaryAction` on the row. Keep the link's focus indicator visible and use `meta.isRowClickIgnored` for selection and action columns.
- **Leaf rows** open the edit form or drawer when the user can edit in the current view, with `onRowClick` for a drawer or a link to a full-page edit form. Omit the editor action for read-only records, denied permissions and Trash. A documented read-only surface such as [API key details](api-keys.md#composition) can be the primary destination. `onRowClick` gives the row a visible focus outline and a translated keyboard hint. Enter and Space run the same action as a pointer click. The actions menu and selection controls keep their own tab stops.
- **Nested lists** include a parent link in the breadcrumb so users can return to the parent list. When a list includes the user's own company, put it first and label it “Your company”. Its row links to its products like any other company row. Keep navigation shortcuts out of the [page header](page.md#header-actions).

### Pinned columns

A table wider than its card keeps its identity and its actions in view, like the fixed columns of antd or Element:

- `DataTable` pins `select` and `name` on the left and `actions` on the right by default when those columns exist. Use `columnPinning={{ left: ['select', '<primary column>'], right: ['actions'] }}` when the record has a different primary column id. Pin only columns that are present.
- Native CSS only: the pinned cells are `position: sticky` with the offset TanStack computes from the column `size`. `DataTable` paints every left-pinned column but the last at exactly its `size` (width / min / max), so the next column's sticky `left` matches the painted width — never leave an 8px gap where scrolled text shows through (`dataTableSelectColumn` is 40px; `dataTableExpandColumn` is 32px). Right-pinned columns that are not the outermost edge do the same. No scroll listeners: the theme reads the scroll cue attributes `useScrollRegion` already sets.
- The theme gives pinned cells the panel background with the row's hover and selected tint on top (the row's tint switches without a transition, so pinned and scrolling cells highlight in the same frame), and a border with a soft shadow on the inner edge **only while columns are hidden under it** (left after scrolling, right while more columns wait). The pinned side drops the scroll-cue fade; the shadow is the cue there.
- Cells keep their DOM order, so reading order, row and cell semantics and the tab order do not change. Works in light, dark and high contrast.
- The pinned primary column leaves room for actions using the width of the table panel, including inside narrow cards on wide screens. Declare `size` for an actions column wider than the 72px default, and truncate long primary labels. The shared table uses one grid of cells, so the headers and body columns stay aligned as it scrolls.
- The playground `#/api-key-list-row` and `#/users` screens show the pattern.

### Responsive breakpoints

Prefer **container / measure-based** overflow (`FilterBar`, `ActionsOverflow`) over hard breakpoints. When a viewport rule is required, treat Tailwind `sm` (640px) as the phone/desktop split already used for filters and pagination. Do not invent product-specific breakpoint scales. Tables scroll horizontally on phones; do not restack columns.

### Wide tables on small screens

On a phone most tables are wider than their card. They keep every column and scroll sideways; the **scroll cue** tells the user that columns are hidden:

- The content fades out over the last 2rem on each side that hides columns (right at rest, both sides mid-scroll, left at the end). A table that fits shows nothing, so desktop tables are unchanged.
- Built in: the `table` container and the `TablePanel` scroller both use `useScrollRegion`, which sets `data-scroll-cue-left` / `data-scroll-cue-right` on scroll, resize and content changes; the `theme` draws the fade as a mask (no colour, so it is right in light, dark and high contrast) and animates it only without reduced motion.
- While it scrolls, the scroller is a focusable region named "Scrollable table" (`a11y.scrollableTable`): Tab reaches it and the arrow keys scroll it. On keyboard focus the fade gives way to the focus ring.
- Nothing to add per page: no wrapper, no extra classes. Do not stack rows below `sm` or hide columns to avoid the scroll; keep the 41px row and put the row actions last as usual, [pinned](#pinned-columns) when the table scrolls. The playground `table` demo has a wide table in a phone-width card.

### Standards drift

Use `@qiick/data-table` for product data tables. F49 checks literal table markup and direct imports of the table primitive in product `resources/js` and Blade. Shared internal markup, including the screen-reader table for shared charts, is covered by registry drift. If a product needs its own table, record `conventions.divergences.F49` in `qiick-standards.json` with `reason`, `decision` and `review_by`. Name the affected tables and why the shared component does not fit. Verify column alignment, internal scroll and keyboard focus at phone widths in light and dark.

## Pagination vs infinite scroll

**Offset pagination** for every tabular admin list (`TablePaginationFooter`). **Infinite scroll** (sentinel + Load more) only for media grids and similar visual collections; keep the documented page size (48 for files — see [files-grid.md](files-grid.md)). Never infinite-scroll a data table.

## Pagination

`TablePaginationFooter` in the `TablePanel` footer, under the table, inside the panel:

- **Left:** counter "1–20 of 67".
- **Centre:** page links: Previous, a compact window of page numbers, Next. The window is the first and last page, the current one with a neighbour on each side and an ellipsis for every gap (`1 … 6420 [6421] 6422 … 12854`), at most seven numbers; near an end it keeps five pages (`1 2 3 4 5 … 120`). Below `sm` the numbers give way to "Page 3 of 120". Page buttons are square up to two digits and widen with longer numbers; numbers and the counter use the UI language's number format. Built by `paginationWindow` (`lib/pagination-window.ts`), not taken from Laravel's own window, which overflows at five-digit pages.
- **Right:** rows-per-page `Select` showing "20 / page", options 10 / 20 / 50 / 100, no label, kept in the `per_page` query param (dropped at the default 20).
- Show the footer when `hasTablePaginationFooter(pagination)`: either there is a second page or choosing the smallest page size changes which records fit on the page. A list of 11–20 records still shows the footer at 20 per page. Changing page size returns to page 1 and preserves search, filters and sort.

## Table loading

Pass `isLoading` to the shared `DataTable` while its rows are pending. It renders skeleton rows in the same columns until initial data arrives and keeps visible rows during a refresh. Treat an empty response as the result only once the request completes. When a list route uses an Inertia deferred prop, render the table with its columns, empty rows and `isLoading` as the fallback.
