# 0020 Calendar fixed weeks and stable popover side

## Status

Accepted

## Date

2026-12-16

## Context

The shared date picker calendar popover changed height between months that span five versus six weeks. Collision flipping then moved the popover above or below the field while the user navigated months, so the control jumped away from the pointer. Turning collision avoidance off to lock the side also disabled horizontal fitting. A separate CSS translation could become stale when Radix moved the wrapper, leaving the panel clipped at the viewport edge.

## Decision

The shared `Calendar` defaults to `fixedWeeks` with outside days shown, so every month paints six week rows at a constant height. Before rendering a new month, `DatePicker` and `DateRangePicker` use Radix's displayed `data-side` as their preferred side. Radix collision handling stays enabled with `sticky="always"` and 16 px of collision padding. The dialog uses Radix's available width and height so the calendar remains scrollable when space is limited. If the trigger or viewport moves vertically and creates a collision, Radix can flip the dialog to keep it usable.

## Alternatives rejected

- CSS `min-height` alone. Empty space without outside days looked broken and still allowed flip when other chrome changed size.
- Always force `side="bottom"`. That clips the popover on short viewports when the field sits near the bottom edge.
- Lock the side with `avoidCollisions={false}` and apply a separate CSS shift. A margin changes the wrapper width and interferes with end alignment. A translation can become stale as Radix updates the wrapper's position.

## Consequences

Products adopt the updated `@qiick/calendar` and `@qiick/date-picker` (and date-range) registry items. Call sites may still pass `fixedWeeks={false}` only for non-popover calendars that need a compact grid.

## Links

- [Date picker standard](../date-picker.md)
- [Implementation PR](https://github.com/qiick-io/app-ui/pull/475)
