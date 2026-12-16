# Architecture Decision Records

Fleet-wide architecture and behaviour decisions for qiick products and packages. Product-specific ADRs live in each product repository and link here instead of copying these records.

Format: [MADR-light](https://github.com/adr/madr/blob/main/docs/madr-light/template.md).

## Index

| #    | Title                                                                                                | Date       | Status   |
| ---- | ---------------------------------------------------------------------------------------------------- | ---------- | -------- |
| 0001 | HSTS one year without preload                                                                        | 2026-12-15 | Accepted |
| 0002 | Standards pack is the single public source                                                           | 2026-11-08 | Accepted |
| 0003 | Auth contract: any OIDC provider, local authorization                                                | 2026-11-02 | Accepted |
| 0004 | One OIDC client package for every product                                                            | 2026-11-18 | Accepted |
| 0005 | Fleet core schema                                                                                    | 2026-11-19 | Accepted |
| 0006 | Core hardening and migrations freeze at first stable                                                 | 2026-11-20 | Accepted |
| 0007 | Shared packages for cross-cutting concerns                                                           | 2026-11-19 | Accepted |
| 0008 | Fleet conventions                                                                                    | 2026-11-24 | Accepted |
| 0009 | Step-up confirmation standard                                                                        | 2026-12-08 | Accepted |
| 0010 | Security and release defaults                                                                        | 2026-12-10 | Accepted |
| 0011 | App UI interaction standards                                                                         | 2026-12-08 | Accepted |
| 0012 | Repository and supply-chain defaults                                                                 | 2026-11-10 | Accepted |
| 0013 | Laravel Boost fleet agent tooling standard                                                           | 2026-12-16 | Accepted |
| 0014 | Ship Laravel Boost guidance in Composer packages                                                     | 2026-12-16 | Accepted |
| 0015 | Shared Passkeys security section                                                                     | 2026-12-16 | Accepted |
| 0016 | Modal required actions as footer buttons                                                             | 2026-12-16 | Accepted |
| 0017 | [Themed outline actions inside forms](0017-themed-outline-actions-inside-forms.md)                   | 2026-12-15 | Accepted |
| 0018 | [List row navigation and parent breadcrumbs](0018-list-row-navigation-and-parent-breadcrumbs.md)     | 2026-12-16 | Accepted |
| 0019 | [Name → slug autofill on create forms](0019-name-slug-autofill.md)                                   | 2026-12-16 | Accepted |
| 0020 | [Calendar fixed weeks and stable popover side](0020-calendar-fixed-weeks-and-stable-popover-side.md) | 2026-12-16 | Accepted |
| 0021 | [Align admin UI interactions](0021-align-admin-ui-interactions.md)                                   | 2026-12-16 | Accepted |
| 0022 | Internally scrolling tables keep a sticky header                                                     | 2026-12-16 | Accepted |

## Product ADR indexes

- [externa-core](https://github.com/qiick-io/externa-core/tree/develop/docs/adr)
- [excubia-app](https://github.com/qiick-io/excubia-app/tree/develop/docs/adr)
- [instituta-core](https://github.com/qiick-io/instituta-core/tree/develop/docs/adr)
- [signaculum-core](https://github.com/qiick-io/signaculum-core/tree/develop/docs/adr)

## How to add a new ADR

1. Add `NNNN-kebab-title.md` with the next number.
2. Use Status, Date, Context, Decision, Alternatives considered, Consequences, Links.
3. Keep the record to one screen; product repos link here for fleet decisions.
4. Update this index.
