# Empty states

**Registry:** `page-empty-state`, `empty`.

**App-ui examples:** [PageEmptyState](../playground/src/demos/page-empty-state.tsx) and [Empty](../playground/src/demos/empty.tsx).

- One component: lucide icon in a `bg-primary/10 text-primary` tile, title, **one** sentence, **one** primary CTA, optional docs link through `@qiick/external-link` (ArrowUpRight, `rel="noopener noreferrer"`). Dashed light border.
- **No records yet** (first use): hide the table and its pagination, never the filter bar: it stays in the same row with `isDisabled` (every control `aria-disabled`); the CTA creates the first record. See [list page, empty list](list-page.md#empty-list).
- **No results** (search, filters or time range match nothing): the filter bar stays fully enabled and `FilterBarNoResults` replaces the table (`SearchX`, "No results for these filters", "Clear all filters", the hint to widen the time range).
- **Trash empty:** icon `Trash2`, CTA "Back".
- Inside columns and panels (chat list, thread pane) use the `Empty` primitive with the same icon tile, `compact` spacing, no CTA. AI empty states tint with `bg-ai/10 text-ai`.

## Loading and recoverable errors

Install `@qiick/page-load-state` for lists and grids that fetch data in the page. Put it in the existing result panel, below the toolbar. Keep the page header and filters where they are. See the playground at `#/page-load-state`.

| Result                                  | Panel                                                                                                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Waiting for the first successful result | `PageLoadState state="loading"` with `layout="list"` or `layout="grid"`.                                                                                |
| Recoverable failure                     | `PageLoadState state="error"` and `onRetry` for the same query, folder or cursor. Pass a localized description when the user can do something specific. |
| Retrying a failed load                  | `PageLoadState state="retrying"` with the same callback. The Retry button stays focusable and suppresses duplicate requests.                            |
| Successful response                     | Render the records, first-use empty state or filtered empty state. A failed or pending request cannot produce an empty state.                           |

During refresh, keep the last successful data for the same query in the panel. Mark its named results region busy and show a small progress indicator. If the refresh fails, show the error above those results and leave them usable. During pagination, keep existing results and show the error at the pagination boundary. Retry that page or cursor without clearing selection or starting over. A new search or folder has its own pending state. Ignore late responses belonging to the previous query.

A preview that reloads while the user edits, such as the effective access of an API key, follows the same rule: keep the previous content under a spinner, at the same height, and announce the new result politely. Show a placeholder only before the first result.

Leave focus in place on failure. If a focused Retry disappears after success, move focus to the results heading or panel with `tabIndex={-1}`. With Inertia v3 deferred props, use the [rescue slot](https://inertiajs.com/docs/v3/data-props/deferred-props#rescuing-deferred-props) and reload the affected prop. Keep full-page errors for failed navigation, sign-in or denied access. Import the `pageLoad.*` locale keys; pass a user-facing error description without server exception text. Add `page-load-state` to `requiredItems` for these screens.

## Optimistic updates

Default to **server-confirmed** UI (the Inertia visit / request finishes, then mutate). Optimistic updates only for low-risk, single-record toggles with an obvious rollback (pin, mark read, mute) and must revert on failure with `toast.error`. Never optimistic for creates that mint secrets, money, permissions, or irreversible deletes. Skeletons, route progress and submit spinners stay the normal loading path; do not invent optimistic list deletes.
