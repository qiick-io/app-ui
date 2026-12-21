# Dashboard

**Registry:** `card`, `kpi-tile`, `instance-health-card`, `page-layout`, `tabs`, `toggle-group`, `table`, `card-table-scroll`, `info-hint`, `page-empty-state`.

**App-ui example:** the [dashboard screen](../playground/src/screens/dashboard.tsx) composes the registry cards and charts.

Product widgets are chosen per product. The admin instance health card is the exception: every product shows it (see below). Use `KpiTile` for key numbers and `PageEmptyState compact` for an empty dashboard panel.

- Link every KPI tile with a natural list or detail page to the destination filtered to what the number counts. See [Key numbers row](charts.md#key-numbers-row).
- `PageLayout scrollContent`. Views (Overview / Health) are line tabs under the header, each with its own URL; the period and scope filters are a segmented `ToggleGroup` in the filter row. See [page.md](page.md).
- Cards are **flat** and sit in a grid: `grid grid-cols-1 gap-4 xl:grid-cols-12`, cards spanning columns (`xl:col-span-4`, `xl:col-span-5`, …).
- Each card: `CardHeader className="pb-3"` with `CardTitle`, then `CardContent`. A `CardDescription` only when it carries data the title cannot ("8 of 22 open problems", "Last hour"), never a sentence that explains the card: see [Page text](page.md#page-text). No extra icons or coloured headers.
- Tables inside cards: `CardTableScroll` (below), names `truncate font-medium` with a `font-mono text-xs text-muted-foreground` secondary line, numbers `text-right tabular-nums`.
- Empty card content uses `PageEmptyState compact`.

## Internally scrolling tables

**Internally scrolling tables keep a sticky header.** The scroll box owns `overflow-auto` and sticky `thead` styles; rows move under the header while the header stays pinned. Use one scroll owner only:

- **Plain table in a card:** wrap `Table` in `CardTableScroll` (`max-h-80` or the fill-row classes below). Do not use a bare `overflow-auto` wrapper.
- **`DataTable` in a card:** wrap it in `CardTableScroll` and pass `isEmbedded` so `DataTable` skips `TablePanel`. Nesting `TablePanel` inside `CardTableScroll` creates a second overflow ancestor and the header scrolls away with the rows.
- **Full list pages:** keep the default `DataTable` → `TablePanel` scroller (no `CardTableScroll`).

## Card grids

A dashboard or overview never shows a ragged gap: no card beside an empty space, at any width (phone, tablet, desktop).

- **Cards in one row share its height.** Grid items stretch by default: never add `items-start` to a card grid. A row of one lonely card beside a hole is a layout to fix, not to ship: widen the card (`col-span-full`), pair it with a sibling of similar weight (two short cards share a row: `xl:grid-cols-2`), or move a number into the key numbers row.
- **A card with a table never stretches its row.** Its table scrolls inside `CardTableScroll`, with the header row sticky on the card surface, and the card header keeps a "View all" link (`CardAction`, `Button variant="outline" size="sm"`) to the full list. Either:
    - a **fixed maximum height**: `<CardTableScroll className="max-h-80">` (`max-h-48` for a short list next to key numbers, `max-h-96` for a long one); or
    - **fills the row** that its siblings set: the card gets `xl:h-0 xl:min-h-full` (it takes the row height without adding to it), `CardContent className="flex min-h-0 flex-1 flex-col"`, and `<CardTableScroll className="max-h-96 xl:max-h-none xl:flex-1">`, so below `xl`, where the cards stack, it falls back to a fixed maximum height.
- **Short cards stack next to a tall one.** Several short cards (infrastructure, dependencies, runtimes) go in one column (`flex flex-col gap-4`) beside the tall card, which fills the row as above. Key number tiles go in the key numbers row or under each other, never stretched beside a list.
- **An odd last tile spans the row** at the two-column width, so five key numbers read 2-2-1 without a hole: add `sm:*:last:odd:col-span-2 xl:*:last:odd:col-span-1` to the key numbers grid (`xl:*:last:odd:col-span-1` only when the `xl` row holds them all).
- Check every grid at phone, tablet and desktop width, in light and dark.

Source: Excubia `components/projects/overview/overview-view.tsx` (short cards beside the checks card that fills the row), `pages/fleet/index.tsx` (a full key numbers row).

## Instance health

Every product shows the same admin-only **`InstanceHealthCard`** as the last card on the dashboard overview, spanning the full 12 columns (`xl:col-span-12`). Product widgets stay first. The playground screen is `#/instance-health` (add `/dark`); `#/dashboard` shows the card in situ.

The card is current state only: no history, charts or new tables. It lists queue (pending and failed jobs), scheduler (last run, late or not), database reachable, cache reachable, disk space, and app version with build ID. When the instance is connected to Excubia it shows a **Details in Excubia** link (`ExternalLink`). Status is a badge with icon and text: **OK**, **Warning** or **Failing**. Colour never carries the status alone.

Only an instance administrator sees it. The server omits the card for everyone else; a null snapshot is for an administrator whose checks could not be read, not a substitute for authorization. Hiding the card in the UI is not enough. The payload never includes secrets, hostnames of internal services or stack traces. Counts, times, percents, version and a public Excubia URL are enough.

Checks stay cheap: no heavy queries per page load; a short cache is fine. A failed check shows **Unavailable** or **Unreachable** on that row, or a failing card when the snapshot itself could not be read (`health={null}`). The dashboard still renders. A scheduler that has never run shows **Never ran**; an unreadable scheduler check shows **Unavailable**. When the failed-jobs count hits the product cap, the card shows that count with a plus (`999+`), not as an exact total.

At 390 px the rows wrap; labels, details and badges stay readable in light and dark. A long build ID wraps, and the full value stays available on the row.

## Key numbers

A row of key numbers at the top of a dashboard uses **`KpiTile`**, with its delta coloured by what the change means and a 30-day `Sparkline`; compositions (severity, check outcomes) go in one card under the row. See [charts.md](charts.md) for the layout, the palette and when not to chart.
