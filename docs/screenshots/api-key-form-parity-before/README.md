# API key create form: Excubia vs Instituta (before shared sections)

Captured after the fleet parity PRs ([Excubia #695](https://github.com/qiick-io/excubia-app/pull/695), [Instituta #572](https://github.com/qiick-io/instituta-core/pull/572)). Both products already mount the registry `ApiKeyForm` inside a right drawer with fixed header/footer, but the **rendered** create surfaces still diverge because product wrappers and defaults differ, and the shared form itself has no section structure, field-help tooltips, or permissions quick-set.

| File                          | Product   | State                                                         |
| ----------------------------- | --------- | ------------------------------------------------------------- |
| `excubia-create-empty.png`    | Excubia   | Empty create drawer (default Projects → Read)                 |
| `instituta-create-empty.png`  | Instituta | Create drawer with Brain fields (default agent, Brain → Read) |
| `excubia-create-expiry.png`   | Excubia   | Create drawer scrolled to expiry / restrictions               |
| `instituta-create-expiry.png` | Instituta | Create drawer scrolled to expiry / restrictions               |

## Difference list (same admin-capable user)

| Area                    | Excubia                                                                                    | Instituta                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Wrapper file            | `api-key-create-drawer.tsx`                                                                | `brain/api-key-create-dialog.tsx` (drawer chrome, legacy name)                                   |
| Form source             | Copied `api-key-form.tsx` with `app-ui.overrides.json` backport                            | Same file hash as Excubia, same override reason                                                  |
| Sections / dividers     | Flat field stack                                                                           | Flat field stack + product “Brain access” heading                                                |
| Field help              | Inline `FieldDescription` under each field                                                 | Same, plus longer Brain scope description under the single resource                              |
| Name                    | Shared label/help                                                                          | Shared label/help                                                                                |
| Owner / role after name | None (inherits signed-in user)                                                             | None in name slot; role lives under Brain access                                                 |
| Permissions resources   | Seven rows (projects, reports, exceptions, findings, runtime, alerts, maintenance-windows) | One row (“AI clients (MCP server) and REST API” → `brain`)                                       |
| Default scopes          | `projects:read`                                                                            | `brain:read`                                                                                     |
| Set all to              | Absent                                                                                     | Absent                                                                                           |
| After permissions       | Effective-access summary only                                                              | Brain access fields (key for, agent name, visibility, areas, path) then effective-access summary |
| Effective-access copy   | Projects-oriented can/cannot                                                               | Brain-oriented can/cannot                                                                        |
| Expiry                  | Shared DatePicker, account zone, 90-day default                                            | Shared DatePicker, account zone; maximum days from `keyExpiry`                                   |
| Restrictions            | IP allowlist + requests/minute                                                             | Same                                                                                             |
| Footer                  | Cancel / Create API key (+ key icon)                                                       | Same                                                                                             |
| Brand chrome            | Blue primary                                                                               | Green primary (theme preset only)                                                                |

Root cause: prior parity compared installed registry files and settings maps, not the composed create drawer DOM. Product slots and defaults are allowed; forking form markup and omitting section structure are not.
