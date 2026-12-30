# 0011 App UI interaction standards

## Status

Accepted

## Date

2026-12-08

## Context

Products were inventing their own patterns for revealing sections, multi-step flows, sensitive confirmations and API key creation. Divergent UI made the fleet harder to learn and to keep accessible.

## Decision

Sections that reveal content use the shared collapsible section with a chevron. Multi-step flows use the shared stepper in the header; finished steps are clickable to go back; the stepper is full width in drawers and modals. Sensitive actions put step-up fields only in the confirmation modal. Long forms split into sections with dividers and inline help. The API key create form is one shared component; products do not fork it.

## Alternatives considered

- Per-product forks of the API key form: rejected; drift and incomplete scope pickers returned immediately.
- Inline step-up fields on the settings page: rejected; confirmation belongs in the modal.

## Consequences

Registry items and docs pages in this repo are the source of truth. Checks warn when a required pattern is missing. Product screens install from `@qiick` rather than redesigning.

## Links

- [docs/sensitive-actions.md](../sensitive-actions.md)
- [docs/stepper.md](../stepper.md)
- Shared API key form: [app-ui#429](https://github.com/qiick-io/app-ui/pull/429)
- Related: [0009 Step-up confirmation](0009-step-up-confirmation-standard.md)
