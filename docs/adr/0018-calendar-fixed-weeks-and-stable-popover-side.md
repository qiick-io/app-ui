# 0018 Calendar fixed weeks and stable popover side

## Status

Accepted

## Date

2026-12-16

## Context

The shared date picker calendar popover changed height between months that span five versus six weeks. Collision flipping then moved the popover above or below the field while the user navigated months, so the control jumped away from the pointer.

## Decision

The shared `Calendar` defaults to `fixedWeeks` with outside days shown, so every month paints six week rows at a constant height. `DatePicker` and `DateRangePicker` lock the Radix popover side chosen on the first place for that open, and stop collision re-flips until the popover closes.

## Alternatives rejected

- CSS `min-height` alone. Empty space without outside days looked broken and still allowed flip when other chrome changed size.
- Always force `side="bottom"`. That clips the popover on short viewports when the field sits near the bottom edge.

## Consequences

Products adopt the updated `@qiick/calendar` and `@qiick/date-picker` (and date-range) registry items. Call sites may still pass `fixedWeeks={false}` only for non-popover calendars that need a compact grid.

## Links

- [Date picker standard](../date-picker.md)
- [Implementation PR](https://github.com/qiick-io/app-ui/pull/475)
