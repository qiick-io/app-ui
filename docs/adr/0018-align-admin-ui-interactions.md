# 0018 Align admin UI interactions

## Status

Accepted

## Date

2026-12-16

## Context

The Externa UI audit compared the four products with app-ui and found inconsistent list, form, confirmation and settings behavior. Some differences came from older examples that disagreed with the current standards.

## Decision

- **Navigation and lists.** Use linked parent breadcrumbs, ghost secondary header icons and a split primary action for alternative outcomes. Rows drill down to the next level or open an available leaf editor. Keep Active and Trash in Filters, and use the shared FilterBar and DataTable for Settings record lists and content lists. [Page](../page.md#header-actions) · [Lists](../list-page.md)
- **Forms.** Use themed section actions, shared footers, visible and semantic required markers, and explicit submit labels. Suggest a slug from the name on create. Existing server-backed availability checks may give early feedback while save still validates the slug (F7 option B). [Forms](../forms.md) · [Copy](../theme.md#capitalisation-and-microcopy)
- **Confirmation and feedback.** Require the record name for single permanent deletion and a short localized phrase with the count for bulk permanent deletion. Keep pending dialogs open. Handle redirect flash centrally and use the inline Saved status for routine Settings saves. [Destructive actions](../destructive-actions.md) · [Notifications](../notifications.md)
- **Settings.** Link the parent breadcrumb to Profile. Give each Connected apps tab a URL and keep integration tests next to their configuration with their own pending state. [Settings](../settings.md)

## Alternatives considered

Dedicated Trash controls and always-active first-use filters would make list behavior inconsistent. Hand-built table and footer layouts would repeat existing accessibility and interaction work. One-click permanent bulk deletion would weaken the safeguard. Local-only Settings tabs would prevent direct links and history restoration.

## Consequences

Products can adopt the documented compositions screen by screen. The app-ui pattern pages carry the acceptance criteria. No product behavior changes until adoption.

## Links

- [App UI #474](https://github.com/qiick-io/app-ui/pull/474)
- [UI standards](../../standards/rules/ui.md)
