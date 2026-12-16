# 0022. Internally scrolling tables keep a sticky header

- Status: Accepted
- Date: 2026-12-16
- Deciders: the maintainer

## Context

Dashboard and runtime cards scroll long tables inside a fixed-height box so the card grid stays even. Nesting the list-page `DataTable`/`TablePanel` (its own `overflow-auto`) inside `CardTableScroll` creates a second overflow ancestor; CSS sticky then pins to the wrong box and the header scrolls away with the rows. Plain `Table` inside `CardTableScroll` already kept the header pinned.

## Decision

Internally scrolling tables keep a sticky header. One component owns vertical scroll:

- Cards: `CardTableScroll` wraps `Table`, or `DataTable` with `isEmbedded` (skips `TablePanel`).
- List pages: default `DataTable` → `TablePanel` (no `CardTableScroll`).

Document the rule in `docs/dashboard.md` and `docs/list-page.md`.

## Alternatives rejected

- Neutralising nested `TablePanel` overflow from `CardTableScroll` with descendant selectors: fights `bg-background` vs `bg-card` sticky paints and hides the composition error.
- Dropping `DataTable` in cards and hand-building every sortable card table: duplicates sort headers and selection behaviour.

## Consequences

Products that nest `DataTable` in `CardTableScroll` must pass `isEmbedded`. New card tables use `CardTableScroll`, never a bare `overflow-auto` wrapper.

## Links

- PR: https://github.com/qiick-io/app-ui/pull/476
- Pattern: [dashboard.md — Internally scrolling tables](../dashboard.md#internally-scrolling-tables)
