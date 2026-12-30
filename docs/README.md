# qiick app UI patterns

New product? Start with [new-product.md](new-product.md).

Fleet browser checks are described in [Rendered UI parity](browser-parity.md).

Run the [WCAG 2.2 AA browser checks](accessibility.md) on product flows and representative screens.

These are the **core** patterns: every qiick app follows them. **Optional** patterns, which an app adopts only when they fit the product, are in [`optional/`](optional/README.md).

Each pattern names the registry items and links to the starter files or playground examples that compose them. The playground renders the full screens: `npm run dev`, then `#/dashboard`, `#/instance-health`, `#/users`, `#/settings`, `#/assistant`, `#/chat`, `#/files` (add `/dark`).

| Pattern                                                          | Page                                             |
| ---------------------------------------------------------------- | ------------------------------------------------ |
| App shell: two-tone sidebar, header, user menu, presence         | [shell.md](shell.md)                             |
| Page: `PageLayout`, header actions, view tabs, segmented filters | [page.md](page.md)                               |
| List page: toolbar, selection bar, overflow, table, pagination   | [list-page.md](list-page.md)                     |
| Settings page: secondary nav, form, Save bar                     | [settings.md](settings.md)                       |
| Forms: page vs drawer vs dialog, `Field`, validation errors      | [forms.md](forms.md)                             |
| Show and hide sections: collapsible section vs accordion         | [disclosure.md](disclosure.md)                   |
| Multi-step flows: stepper in the header                          | [stepper.md](stepper.md)                         |
| Date and time pickers                                            | [date-picker.md](date-picker.md)                 |
| Detail page: record header, status, fields                       | [detail-page.md](detail-page.md)                 |
| Auth pages and SSO                                               | [auth.md](auth.md)                               |
| Error pages 403 / 404 / 500 / 503                                | [error-pages.md](error-pages.md)                 |
| Empty, loading and recoverable error states                      | [empty-states.md](empty-states.md)               |
| Loading states (partial reload, spinners, `aria-busy`)           | [loading-states.md](loading-states.md)           |
| Destructive actions                                              | [destructive-actions.md](destructive-actions.md) |
| Sensitive actions: step-up at confirmation                       | [sensitive-actions.md](sensitive-actions.md)     |
| API keys: storage, scopes, show-once secret, rotation, key list  | [api-keys.md](api-keys.md)                       |
| Dashboard cards                                                  | [dashboard.md](dashboard.md)                     |
| Charts and key numbers: KPI tiles, compositions, time series     | [charts.md](charts.md)                           |
| Notifications: toasts, bell and drawer                           | [notifications.md](notifications.md)             |
| Chat and Assistant                                               | [chat-and-assistant.md](chat-and-assistant.md)   |
| Files grid                                                       | [files-grid.md](files-grid.md)                   |
| Theme: tokens, presets, control scale                            | [theme.md](theme.md)                             |

Optional patterns: [`optional/README.md`](optional/README.md) explains adopting one (`patterns` in `qiick-standards.json`) and the page template; the list is in [`standards/patterns.json`](../standards/patterns.json).

Core shell controls include the [command palette](command-palette.md) and [keyboard shortcuts dialog](keyboard-shortcuts.md).

Backend conventions (with the summary in [`standards/rules/backend.md`](../standards/rules/backend.md)): [roles and permissions](roles-and-permissions.md), [permission and API scope catalogue](permission-catalogue.md), [API](api.md), [realtime](realtime.md), [security headers](security-headers.md) (includes **F56** HSTS), [logging and activity log](logging-and-audit.md), [CSV export](csv-export.md), [AI backend](ai-backend.md). Decision records: [`adr/`](adr/).

Composer packages: [shared Laravel / PHP compatibility matrix](package-matrix.md) (reusable workflow, add/drop policy, `fromJSON` consumption). Product dependency inventory and alignment proposals: [fleet-dependencies.md](fleet-dependencies.md).

Fleet discoverability: [AI-readable documentation (F55)](ai-readable-docs.md) (`llms.txt`, Markdown alternates, schema.org, crawler policy).

Fleet product checklist for delegated setup and configuration: [AI-first ergonomics](standards/ai-first-ergonomics.md).

Rules for all of them: [`../AGENTS.md`](../AGENTS.md). Copy the code and the positions; if a screen needs something not covered by a pattern, ask the maintainer.
