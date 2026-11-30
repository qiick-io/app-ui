# Empty states

**Registry:** `page-empty-state`, `empty`.

**Copy from externa-core:** `components/admin/page-empty-state.tsx`, `components/empty-status.tsx`, reference use in `pages/admin/users/index.tsx`.

- One component: lucide icon in a `bg-primary/10 text-primary` tile, title, **one** sentence, **one** primary CTA, optional docs link (link button with `ArrowUpRight`). Dashed light border.
- **No records yet** (first use): hide the table and its pagination, never the filter bar: it stays in the same row with `isDisabled` (every control `aria-disabled`); the CTA creates the first record. See [list page, empty list](list-page.md#empty-list).
- **No results** (search, filters or time range match nothing): the filter bar stays fully enabled and `FilterBarNoResults` replaces the table (`SearchX`, "No results for these filters", "Clear all filters", the hint to widen the time range).
- **Trash empty:** icon `Trash2`, CTA "Back".
- Inside columns and panels (chat list, thread pane) use the `Empty` primitive with the same icon tile, `compact` spacing, no CTA. AI empty states tint with `bg-ai/10 text-ai`.
