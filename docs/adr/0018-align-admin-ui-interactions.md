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

## External basis and Qiick choices

- Hierarchical breadcrumbs link ancestors. WAI guidance covers named controls, mixed selection, menu buttons and visible keyboard focus. The header composition, Back-button omission, ghost variants, split action, overflow layout, row destinations, page-scoped selection, filter placement, pagination and specific Settings URLs are Qiick choices. [NN/g Breadcrumbs](https://www.nngroup.com/articles/breadcrumbs/) · [APG Breadcrumb](https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/) · [APG Checkbox](https://www.w3.org/WAI/ARIA/apg/patterns/checkbox/) · [APG Menu Button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/) · [WCAG 2.4.7](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html) · [WCAG 4.1.2](https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html)
- Required inputs need labels or instructions. Descriptive submit labels and one main action follow GOV.UK guidance. The asterisk and shared hint, named footer slots, outline treatment, header placement, exact wording, admin password lifecycle and slug handling are Qiick choices. [WCAG 3.3.2](https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html) · [GOV.UK Button](https://design-system.service.gov.uk/components/button/)
- Confirming consequential data changes is one error-prevention technique. Alert dialogs expose a title and message, and status messages must be perceivable without moving focus. Typed names and bulk phrases, exact matching, dialog pending behavior, a single flash consumer, inline Saved placement and independent integration probes are Qiick choices. [WCAG 3.3.4](https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-legal-financial-data.html) · [APG Alert Dialog](https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/) · [WCAG 4.1.3](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)

## Alternatives considered

Dedicated Trash controls and always-active first-use filters would make list behavior inconsistent. Hand-built table and footer layouts would repeat existing accessibility and interaction work. One-click permanent bulk deletion would weaken the safeguard. Local-only Settings tabs would prevent direct links and history restoration.

## Consequences

Products can adopt the documented compositions screen by screen. The app-ui pattern pages carry the acceptance criteria. No product behavior changes until adoption.

## Links

- [App UI #474](https://github.com/qiick-io/app-ui/pull/474)
- [UI standards](../../standards/rules/ui.md)
