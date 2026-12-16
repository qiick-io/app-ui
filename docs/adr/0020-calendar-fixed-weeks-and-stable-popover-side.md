# 0020 Calendar fixed weeks and stable popover side

## Status

Accepted

## Date

2026-12-16

## Context

The shared date picker calendar popover changed height between months that span five versus six weeks. Collision flipping then moved the popover above or below the field while the user navigated months, so the control jumped away from the pointer. An earlier approach locked the first side and turned collision avoidance off, which stopped flips but clipped the panel off-screen near viewport edges and left a stale lock after range Apply, Clear or selection. Keeping `avoidCollisions` after the lock still allowed Radix `flip()` to change the rendered side when the anchor moved while the dialog stayed open.

## Decision

The shared `Calendar` defaults to `fixedWeeks` with outside days shown, so every month paints six week rows at a constant height. `DatePicker` and `DateRangePicker` lock the Radix popover side chosen after the first placed position (`onPlaced`), then set `avoidCollisions={false}` so flip cannot change that side for the rest of the open session. Horizontal fitting uses CSS `translate` (not margin) against the viewport edges so Floating UI’s measured layout width stays unchanged and end-align cannot cancel the shift; the clamp re-runs after placement frames settle. Vertical fitting uses a viewport-bounded, keyboard-scrollable popover shell (`max-height` with `overflow-y: auto`) so six week rows stay available without clipping day buttons. The lock clears on every close path including selection, Apply and Clear.

## Alternatives rejected

- CSS `min-height` alone. Empty space without outside days looked broken and still allowed flip when other chrome changed size.
- Always force `side="bottom"`. That clips the popover on short viewports when the field sits near the bottom edge.
- Keep `avoidCollisions` and `sticky="always"` after locking `side`. That still enables flip, so an open dialog can jump when the anchor moves or placement recomputes.
- Lock the side and set `avoidCollisions={false}` with no other fitting. That disables horizontal shifting as well as flipping, so the panel can open partly outside the viewport unless a clamp and scroll shell compensate.
- Clamp with `margin-inline-start`. That grows the floating wrapper’s layout width, so end-aligned repositioning moves the panel back off the left edge.

## Consequences

Products adopt the updated `@qiick/calendar` and `@qiick/date-picker` (and date-range) registry items. Call sites may still pass `fixedWeeks={false}` only for non-popover calendars that need a compact grid.

## Links

- [Date picker standard](../date-picker.md)
- [Implementation PR](https://github.com/qiick-io/app-ui/pull/475)
