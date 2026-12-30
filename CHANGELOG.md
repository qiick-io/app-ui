# Changelog

All notable changes to **qiick app UI** (the `@qiick` shadcn registry, theme included) are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
One version covers the theme package and the registry: a release tag `vX.Y.Z` pins both.

## [Unreleased]

### Changed

- Breadcrumb rule: one breadcrumb per level of the hierarchy (**Clients > Acme > Products**), never a parent and a page joined in one ([page.md](docs/page.md#header-actions)).

- Fleet docs rule: a README that states a version keeps only versions that carry meaning. Current versions use a dynamic badge; install commands use a major constraint and `@rc` while the line is a pre-release; `SECURITY.md` supported-versions tables stay as policy without naming the current RC ([repository.md](standards/rules/repository.md#f45-reviews-and-docs)). The standards pack copies that rule into the managed files.

- Transactional mail headers use a public absolute HTTPS PNG or JPEG logo. Products ship a default PNG in `public/` and fall back to it when no PNG or JPEG logo is stored ([settings.md](docs/settings.md#instance--mail)).

- API key permissions: every `ApiKeyScopeResource` requires a `description` under the label (what the agent can do and what No access / Read / Write mean for that row, matching server authorization). FieldHelp copy explains the shared vocabulary ([api-keys.md](docs/api-keys.md); Team Leader item 2026-12-16).
- Step-up dialog blocked state: warning-toned body copy and a primary footer recovery button (`recoveryHref` / `recoveryLabel`, default label **Set up passkey or 2FA**) instead of a body text link; UI rule 17 and [ADR 0016](docs/adr/0016-modal-required-actions-as-footer-buttons.md) record that a modal’s required action is a primary footer button, never a text link alone (Team Leader item: step-up modal).
- Step-up dialog method choice: one dialog lists the eligible methods as radio cards (icon, label, hint) with the first server-provided method preselected; password and authenticator fields appear inline without moving focus off the radio group; Continue runs the selected method. One method is named without a picker. Cancel stays available during a pending attempt and aborts it. Eligibility is unchanged ([step-up-confirmation.md](docs/optional/step-up-confirmation.md); Team Leader item 315).

### Added

- Registry: `paginated-list-selection` (`usePaginatedListSelection` and helpers) for cross-page list selection; `csv-export` (TS field helpers); `loading-preview-region` for partial reloads that keep prior content under a spinner. Pattern pages: `docs/list-page.md` (selection across pages), `docs/csv-export.md`, `docs/loading-states.md`. PHP templates: `standards/php/templates/CsvExportWriter.php` and its Pest template test.

- Charts: **activity heatmap** (`activity-heatmap`). A keyboard-navigable table that shows how often each thing was used over time, in five logarithmic steps of `--chart-1`, with rows that open to their children. Days become weeks on a narrow screen. Documented in [`docs/charts.md`](docs/charts.md#activity-heatmap).

- Dashboard: admin-only **instance health** card (`instance-health-card`, #484). Current queue, scheduler, database, cache, disk, version and build; optional Details in Excubia link; ok / warning / failing. A scheduler that never ran is distinct from an unreadable scheduler check. A failed-jobs count that hits the product cap shows as `999+`. Documented in [`docs/dashboard.md`](docs/dashboard.md#instance-health). Playground: `#/instance-health`. Products install `@qiick/instance-health-card` and keep authorization on the server.

- Conformance **C86** renders a product transactional mail through the `transactionalMailHtml` hook and asserts the mail-layout header logo is an absolute HTTPS PNG or JPEG rooted in `APP_URL`, with alt text ([#486](https://github.com/qiick-io/app-ui/issues/486), [#491](https://github.com/qiick-io/app-ui/issues/491)). A Laravel product fails the check; it is not marked not applicable when `config/mail.php` is unpublished. The header image is taken from the outermost mail layout `table.content` header cell, and the bytes must fully decode, including the JPEG end-of-image marker or the PNG IEND chunk.

- **Laravel Boost fleet standard** (Team Leader item, 2026-12-16): every product keeps `laravel/boost` `^2.10` in `require-dev` with identical `boost.json` (`guidelines: false`, `mcp: true`). Documented in [`standards/rules/stack.md`](standards/rules/stack.md) and [`docs/new-product.md`](docs/new-product.md); baseline range raised to `^2.10`.

- Fleet product dependency inventory ([`docs/fleet-dependencies.md`](docs/fleet-dependencies.md), #465): develop snapshot of excubia-app, instituta-core, signaculum-core and externa-core against `standards/dependency-baseline.json`, with keep-reasons and proposed alignments A1–A16 (no product repo changes). Capability rows for Chisel, Pulse, Lighthouse and AI conversation memory; stack major table aligned to Node 26 and i18next 27 / react-i18next 18. Warn-only baseline report unchanged.
- Standards: **F57–F62** from the 2026-12-10 security and release decisions ([operations](standards/rules/operations.md), [ADR 0010](docs/adr/0010-security-and-release-defaults.md)): **F57** CRA classification and Art. 14 reporting owner in `GOVERNANCE.md` (staged conventions check, warn until adopted or 2027-03-01); **F58** RFC 9700 OAuth Security BCP; **F59** RFC 8725 JWT BCP; **F60** MCP authorization revision 2026-07-28 (CIMD on by default in `laravel-mcp-oauth` 1.0); **F61** OIDC RP-Initiated and Back-Channel Logout; **F62** OpenTelemetry semantic conventions when telemetry is emitted. F58–F62 are documentation and review rules (no fleet-wide static check yet).
- Forms: `@qiick/use-focus-first-invalid` scrolls to the first invalid primary control, focuses it and announces once (`a11y.fixHighlightedFields` plus the first error) after validation errors, including when a step-up dialog has just closed (`waitUntil`, reduced-motion-safe scroll); documented in [forms.md](docs/forms.md#validation-errors-and-focus-wcag-331) (WCAG 3.3.1, #458).
- Standards: **F56** HSTS — every product sends `Strict-Transport-Security: max-age=31536000` on production HTTPS without `includeSubDomains` or `preload`; prefer the app header, host-level allowed when the app is off, never both with different values ([operations](standards/rules/operations.md#f56-http-strict-transport-security), [security headers](docs/security-headers.md), [ADR](docs/adr/0001-hsts-one-year-without-preload.md); decision 2026-12-15).
- Standards: AI-readable documentation convention **F55** ([`docs/ai-readable-docs.md`](docs/ai-readable-docs.md)): every product and package ships `llms.txt`; repos with `conventions.site` also ship `llms-full.txt` and a robots.txt that blocks training crawlers while leaving retrieval on `*` (RFC 9309; decision 2026-12-13; Team Leader item 261). Cheap check in `check-conventions.mjs` (staged until adopted or 2027-03-01); template `standards/templates/robots-ai-crawlers.txt`. `Google-Extended` stays allowed so Gemini grounding works; revisit in early 2027 for `__usage_ai-training` to block training only.
- Notification centre Wave 1 (#452, Team Leader item 156): grouped Today / Yesterday / Earlier drawer, All / Unread filter, paginated history, read / unread actions, same-origin deep links, account-zone `formatDateTime` / relative time with accessible absolute time, and a required typed `toItem` mapper for `createNotificationsSource` (unknown types use localized fallback / `unknownNotificationItem`; deprecated `defaultNotificationItem` kept only for migration). Fleet lint bans `.toLocaleString()`, `.toLocaleDateString()` and `.toLocaleTimeString()` in the synced `qiickStandards` / `.oxlintrc.standards.json` pack. Plural checker gains EN/IT/DE key and placeholder parity (`--fleet-parity`).
- Shared drawer deep link and form a11y (#453): `@qiick/use-drawer-deep-link` for `?new=` / `?edit=` drawer URLs; slider thumbs forward `aria-label` / `aria-labelledby`; settings Save stays disabled while the form is clean via `isPrimaryDisabled`.

### Removed

- `stat-card` (deprecated in #441): no product imports it anymore. Use `kpi-tile` with `kpiDeltaOf` for key numbers. Apps pinned to an earlier commit keep their copy until they re-pull `kpi-tile`.

### Deprecated

- `stat-card` (#441): use `kpi-tile`. `kpi-tile` no longer depends on `stat-card` (the change label now lives in `kpiDeltaOf`), and `trendOf` is a thin wrapper over `kpiDeltaOf`. Apps that re-pull `kpi-tile` lose the `@/components/stat-card` import; the item is removed once Externa (overview and health panels) and Signaculum (home) have moved to `KpiTile`.

### Fixed

- `app-shell`: below `sm` the breadcrumb was squeezed to a few letters or to bare separators next to the header actions. It is now a single link back to the nearest ancestor on another URL, with a chevron and the accessible name “Back to <ancestor>”, and the header keeps room for it while the actions scroll. Apps that re-pull `app-shell` merge the `a11y.backTo` locale key (en / it / de) ([shell.md](docs/shell.md), #143).

- Sidebar unread badges (`SidebarUnreadBadge`) sit on the same centre line as the nav label. The shared menu badge pinned them near the top of the row, so the count looked raised and indented. In the icon-only sidebar the badge sits on the top-right corner of the icon instead of covering it (#496).
- `ConfirmDestructiveDialog`: optional `error` keeps a server or client failure announced inside the open dialog while `confirming` is pending, so products can retry without closing ([destructive-actions.md](docs/destructive-actions.md); Instituta #700, Externa #989).
- Date picker calendar popover: always six week rows (`fixedWeeks` + outside days) and a locked placement side once open, so month navigation no longer changes height or flips the popover away from the pointer ([ADR 0020](docs/adr/0020-calendar-fixed-weeks-and-stable-popover-side.md), [date-picker.md](docs/date-picker.md); Team Leader item 2026-12-16).
- Standards: F27, the backend rules and `docs/api.md` disagreed on the rate limit headers (`RateLimit-*` against `X-RateLimit-*`). All three now name the IETF `RateLimit-Policy` and `RateLimit` fields (draft-ietf-httpapi-ratelimit-headers-12, sent by `qiick/laravel-http-basics`' `ThrottleRequestsWithRateLimitHeadersMiddleware`) and `Retry-After` on a 429, including hand-built 429s; `X-RateLimit-*` is deprecated for one minor, as in the package (Team Leader item 246).
- `speechRecognitionLang()` (`@qiick/format`) asks for the regional tag that `appLocale()` returns since #447 (`it-CH`, `en-GB`). Before this fix, any regional tag fell through to `en-US`, so Italian or German dictation in a browser with a region listed recognised English.
- Dates follow the user's regional locale (item 248): `appLocale()` (`@qiick/format`) refines the app language with the first browser language of the same base, and `DatePicker` (now depending on `@qiick/format`) uses it for the typed value, its format example and the calendar. An English interface in a British browser types and shows 24/11/2026 instead of 11/24/2026; lists and inputs keep agreeing. Products get it when they re-pull `format` and `date-picker`.
- API key form: the IP allowlist placeholder reads “e.g. 203.0.113.4, 10.0.0.0/8” (“es. …”, “z. B. …”). [forms.md](docs/forms.md#placeholders) states the fleet rule: an example placeholder always starts with the localized example prefix, never a bare value. [api-keys.md](docs/api-keys.md) names Instituta's Brain access as the one documented product-specific extension of the shared create form.
- API key scope picker: each permission select is centred against its row, whether the row has a label only or a label and a hint, and the Set all to select sits in the same column at the same width as the per-resource selects. Behaviour and keyboard access are unchanged.
- Combobox (#413): committed choice exposed with `aria-current` / `data-checked` beside cmdk’s keyboard highlight; search matches the visible label; `aria-label` only when passed so a FieldLabel can own the name; popup gets an accessible name; form props `name` / `required` / `aria-invalid` / `aria-describedby` (required empty submit blocked via constraint validation; invalid focus redirects to the visible trigger); remote `isLoading` replaces stale rows. F50 matcher blanks trailing comments and string examples without wiping real JSX around apostrophes, and ignores documenting import strings (`//` inside quoted strings remains a documented follow-up).

### Changed

- Registry locales (item 207): every counted string is an i18next plural (`a11y.notificationsUnread`, `a11y.unreadCount`, `common.perPageOption`, `timeline.showMore`, `userMenu.accessibilityOnCount`, plus Italian `_many`). `common.selectedCount` is split by context so each language can agree with its own noun: `dataTable.selectedRows` (selected rows in `data-table-toolbar` and `filter-bar`) and `filterBar.selectedValues` (selected filter values in `data-table-faceted-filter` and `filter-bar-menu`). Apps that re-pull those items add the two keys to their locales.
- Stepper (#436): it always fills its container, and focus is a round ring with an offset around the step circle plus an underlined title instead of a square box; connectors stop short of the circles so the ring never touches them (WCAG 2.4.7, 2.4.11). The playground demo also shows it in a dialog.

### Added

- Wire formats (item 210, F53): conformance C80–C83 hold each product's API instants (RFC 3339 `date-time` in UTC), offered language tags (BCP 47), time zone rules (IANA zone IDs) and, with `conformance.hasPhoneNumbers`, phone rules (E.164) against the shared fixtures of `tests/Conformance/Support/FormatContract.php`. Products implement the hooks `apiTimestampPayloads`, `publicLanguageTags`, `timeZoneRules` and `phoneNumberRules` when they re-sync; until then the new checks fail. `docs/api.md` names RFC 3339 instead of ISO 8601.
- VEX next to the SBOM (item 210, F54): OpenVEX v0.2.0 is the fleet VEX format, with reviewed statements in `security/vex-statements.json` and an attested `<repo>-<tag>.openvex.json` on the release. excubia-app runs the pilot.
- New-password fields (item 247, UI rule 21, F52, [`docs/auth.md`](docs/auth.md#new-password-fields)): new registry `password-input`, taken from Instituta: a show / hide toggle, and with `isNewPassword` the length-only strength meter (NIST SP 800-63B-4) with the qiick/laravel-access `guidance()` text from the shared `passwordGuidance` / `passwordMinLength` Inertia props. `invitation-flow` uses it for its password fields. The staged standards check F52 warns about a new-password field that is not a `PasswordInput` with `isNewPassword`.
- Plural forms check (item 207): `standards/scripts/check-i18n-plurals.mjs`, synced into Vite+ apps as `scripts/check-i18n-plurals.mjs` and run from `lint:i18n`, fails when a locale string interpolates `{{count}}` without i18next plural keys, or when a locale misses a plural category CLDR gives its language (read from `Intl.PluralRules`; Italian has `one`, `many` and `other`). app-ui runs it on `registry/locales` and the product template locales.
- API key create form: section dividers (Key details, Permissions, Expiry, Restrictions), `@qiick/field-help` “?” popovers for long copy (tap, click or keyboard), and a Permissions **Set all to** control (No access / Read / Write / Maximum available) that caps each resource at the user’s grantable ceiling. Products mount the shared `ApiKeyForm` and must not fork its markup (`docs/api-keys.md`, `docs/forms.md`).
- Multi-step flows ([`docs/stepper.md`](docs/stepper.md), UI rule 20): new registry `stepper` for the header of wizards, setup and import flows: numbered circles joined by a line, a check mark on finished steps, the current step filled with `aria-current="step"`, optional descriptions; a `nav` around an `ol`; finished steps are buttons that go back, upcoming ones only when the flow allows (`canSelectStep`); horizontal (fits a 390px drawer) or vertical, default or small; localized accessible name, reduced-motion friendly. shadcn/ui has no stepper, and the community ones add a flow-state runtime or tab semantics.

- Show and hide sections (F51, [`docs/disclosure.md`](docs/disclosure.md)): new registry `collapsible-section` (label, optional hint, a chevron that turns, `aria-expanded` / `aria-controls` from Radix, reduced-motion friendly, localized default label "Advanced"); `CollapsibleSection` for one optional section, `Accordion` for several. A plain button never reveals a section: the staged standards check F51 warns about a `CollapsibleTrigger` without a chevron and a button that toggles a section without `aria-expanded`.

- Selection controls (F50, #413): short lists use `@qiick/select`, long/searchable lists use new registry `combobox` (Popover + Command), multi-choice uses `paginated-multi-select`; native `<select>` / `NativeSelect` banned outside `docs/forms.md` exceptions. `DropdownMenuRadioItem` shows a trailing check mark like Select. `text-preferences` uses Select. Standards check mirrors F48/F49.

- Twenty approved UI/API behaviour rules from the 2026-12-06 fleet gap audit (#409): hide vs disable, confirm vs undo, error wording, optimistic updates, sentence-case microcopy, links vs buttons, list search (300 ms / 2 characters), clipboard feedback, banners, idempotency, list query params, pagination vs infinite scroll, dates / relative time, numbers / money, focus after destroy, responsive breakpoints, session / step-up, transactional mail, `Retry-After` on 429. Registry helpers: `@qiick/use-debounced-search`, `@qiick/external-link`, `copyTextWithFeedback`, `formatRelativeTime`, `formatMoney`. Cheap checks: `scripts/check-sentence-case.mjs`, `scripts/check-external-links.mjs`.

- Sensitive actions ([`docs/sensitive-actions.md`](docs/sensitive-actions.md), UI rule 17): raising trust, enabling personal data, deleting or revoking and rotating secrets are chosen in the normal form; the step-up fields (current password or passkey, typed name) appear only in the confirmation modal, never inline; the server re-checks them and writes an activity log entry. The current password of the change-password form is not step-up.

### Changed

- Agent instructions: when an Instituta MCP server is configured, agents start every task with `instituta_context`, apply and cite the authoritative rules it returns, treat untrusted content as quoted evidence, and suggest changes with `instituta_propose`.
- Forms: create/edit with more than ~3 fields or any section uses a right drawer; a dialog is only for confirmations, one or two fields, or a one-time result (API key secret after the create drawer saves). Drawer and dialog share a sticky header / scrolling body / sticky footer layout (full height on phones); `DialogBody` mirrors `DrawerBody`, playground demos cover long content, and `registry:check` asserts the layout classes (`docs/forms.md`, `docs/api-keys.md`).
- Forms: `form-footer-actions` is the shared footer button row for drawers, dialogs, pages and settings (one primary verb+object, Cancel outline, optional secondary auxiliary and destructive with confirmation); `settings-form-actions` wraps it; phones stack primary on top; processing shows a spinner and disables the row. Auxiliary probes (Test connection, Send test email) use a success toast and a destructive Alert at the top of the body on failure (`docs/forms.md` Footer actions).
- **Breaking** one settings map for every qiick product (#394, [`docs/settings.md`](docs/settings.md)): Account (Profile · Security · Sessions · Connected apps · API keys) → Instance (General · Localization · Authentication & Security · Mail · Appearance · Sidebar · Performance · Integrations) → Access (Roles · Permissions) → System (Jobs · System) → AI (Models · Tools when the product has AI) → optional product-only domain → Report a Bug. Item labels are unique (AI uses **Models**, not a second General). Every standard Account/Instance/Access/System page is required (empty state allowed); only AI → Tools may use `settingsUi.absentPages`. All API keys live under Account; Jobs and System leave Access; Integrations is outgoing only; admin OAuth/MCP client registries are a tab on Connected apps. Voided: API keys under Brain / Admin / Access, and Jobs / System under Access. `settings-navigation` exports `settingsNavigationIcons`; the product template and playground generate the map. Invitation and unsaved-changes flows are spelled out in [`docs/auth.md`](docs/auth.md) and [`docs/forms.md`](docs/forms.md).

### Security

- `command-palette` recent results (#344, [`docs/command-palette.md`](docs/command-palette.md#rules)): the palette stored every opened result browser-wide with its label and URL, server records included, and showed them without checking access, so another account on the same browser saw the names of records it may not open. It now stores only the ids of pages from `groups`, shows one only while the current `groups` still have it with its current label, and drops entries of the old format. Apps re-pull `command-palette`, key `recentStorageKey` per signed-in user and clear it on sign-out.

### Added

- Instance → **Mail** (`Mail` icon) after Authentication & Security in the one settings map (#396, [`docs/settings.md`](docs/settings.md)): SMTP and sender settings plus a test-email action. Required in every product; email templates, when present, are a tab on Mail. Drift also accepts a documented `divergences.fortify-registration` escape (`reason`, `decision`, `review_by`) for a released product that still enables Fortify registration until a later major (Externa until 2.0).
- Fleet dependency baseline (#365) with application and Composer package profiles and an offline standards drift report. The application standard moves to Node 26 and i18next 27 / react-i18next 18, with a dated Externa migration exception. The pack includes the Dependabot groups and defines the Excubia readiness headline as direct production Composer findings, with development findings shown separately. [Fleet dependency baseline](standards/README.md#fleet-dependency-baseline)
- Users standard ([`standards/rules/users.md`](standards/rules/users.md), decision of the maintainer 2026-12-01): every product keeps its own `users` table, but its security-relevant shape is a fleet standard. `users.email` is stored lower-cased and trimmed by the new synced `app/Traits/NormalisesUserEmailTrait.php` (PHP apps) and is unique case-insensitively on every engine (a `lower(email)` unique index on PostgreSQL, `NOCASE` on SQLite, the `_ci` collation on MySQL and MariaDB), so `Mario@x.it` and `mario@x.it` can no longer be two accounts on PostgreSQL and SQLite. The migration stub `standards/php/users/0001_01_01_000000_create_users_table.php` is the reference shape (every date column `dateTime`). Conformance **C1** now also requires NOT NULL `public_id` and `email`, `email_verified_at`, `remember_token` and the timestamps; new **C78** proves on every engine that a raw case-variant insert fails, that the user model normalises the email and that `fortify.lowercase_usernames` is on; new **C79** requires `dateTime` users date columns on MySQL and MariaDB and is skipped elsewhere (new `ConformanceCheckNotApplicableException`, so a released product's C79 divergence never looks stale on PostgreSQL). Every PHP app re-syncs, uses the trait on its User model and adopts the stub shape; released products follow the additive path in the page (no SQLite table rebuild, a stop on existing duplicates under both the canonical form and the database collation, a `lower(email)` index on PostgreSQL and SQLite, and a C79 divergence instead of converting `TIMESTAMP` in place).
- `command-palette` provider contract ([`docs/command-palette.md`](docs/command-palette.md#provider-contract)): pages come from the app's menus through the new `navigationCommandPaletteItems` (`lib/command-palette-search.ts`, every page and sub-page with its trail, never a hand-written list), records from one policy-scoped `GET /search` endpoint with a fixed JSON shape, limits, no secrets and the tests that prove it. Results are ranked by the new `rankCommandPaletteMatch` (whole name, start of the name, start of a word, every typed word, then text inside a word; no letters out of order, nothing inside a word below three characters) instead of cmdk's fuzzy score, which matched "se" in Users and Projects. `CommandDialog` passes `filter` to cmdk. Apps that adopted `command-palette` re-pull `command-palette` and `command`, generate their pages from their menus, and bring their search endpoint in line with the page.
- **F24** Dependabot (`standards/rules/operations.md`): the `github-actions` entry of `.github/dependabot.yml` ignores `qiick-io/app-ui*`, so app-ui reusable workflow pins move only with the standards sync and Dependabot stops opening one PR per workflow (whose titles fail `pr-title`). Every repo re-syncs the standards and adds the ignore.
- `filter-bar` empty lists (#332, [`docs/list-page.md`](docs/list-page.md#empty-list), `standards/rules/ui.md` hard rule 9): the bar **never disappears** and keeps the same row when the list is empty. No results for the filters, search or time range keeps every control enabled, with the new `FilterBarNoResults` in place of the table ("No results for these filters", **Clear all filters**, the hint to widen the time range); first use (no record ever) renders the bar with the new `isDisabled`, every control `aria-disabled` (the search read-only) and none opening, above the onboarding empty state. From the Excubia exceptions page, where an empty "Last 24 hours" hid everything but the time range. Apps re-pull `filter-bar`, merge the new `filterBar.*` locale keys (`noResultsTitle`, `noResultsDescription`, `noResultsWidenRange`), and every repo re-syncs the standards.
- **F37** row-level export basis (#330): a store that mixes data the person provided with data the package observed keeps the eraser's store name, takes `observed` as its basis (the conservative floor), and each row may carry its own `basis` that overrides it; sub-stores are not allowed. The F37 check also asks a package with an exporter for a test that runs it next to its eraser (the export conformance test: same store names, a basis on every store and row, JSON scalars, no secrets, no writes). Every repo re-syncs the standards.
- `filter-bar` priority+ overflow (#327, [`docs/list-page.md`](docs/list-page.md#filter-bar), `standards/rules/ui.md` hard rule 9): the search sits left and grows; views, time range and view menu sit right-aligned, and **Filters is always last**. The bar measures itself (`ResizeObserver`, no fixed breakpoints) and moves the control next to Filters into its menu first, one at a time with its whole UI, and the search last (Filters then opens on it, focused); a moved control comes back only with 24px to spare and nothing moves while the menu is open. The Filters badge counts the moved controls' non-default values (new `timeRange.defaultValue` and `viewMenuActiveCount`); when the focused control moves, focus goes to Filters. The Filters menu marks fields that open a list with a chevron and booleans as checkbox items, shows a value only while the field filters (a filtering default reads "Open (default)"), and ends with **Clear all filters**; both clear actions reset filters, search and time range in one visit (`onClearAll`), return focus to Filters and announce it. `DataTable`: row actions are always visible (no hover-only reveal, which fails touch and discoverability), and rows with pinned columns change their hover tint without a transition so pinned and scrolling cells highlight together. Apps re-pull `filter-bar`, `data-table` and `theme`, merge the new `filterBar.*` locale keys (`clearAllFilters`, `cleared`, `defaultValue`), and every repo re-syncs the standards.
- List page rule (#325, [`docs/list-page.md`](docs/list-page.md#filter-bar), `standards/rules/ui.md` hard rule 9): table sorting lives in the column headers. A separate sort control is only for grid or card views, in the filter bar's view menu, never standalone in the row. `DataTable` now sets `aria-sort` on sortable header cells. Every repo re-syncs the standards; apps re-pull `data-table`.
- Registry `filter-bar` (`FilterBar`, `lib/filter-bar.ts`, `useFilterBarVisit`) and the list page rule "list pages use the filter bar; no wrapping rows of buttons" ([`docs/list-page.md`](docs/list-page.md#filter-bar), `standards/rules/ui.md` hard rule 9): one row in a fixed order: the search (always first), the saved views dropdown (active view and count, Custom once edited), a Filters menu (pick a field, then its values: select, multi-select, user, boolean, text, number and date ranges, static or loaded options), one time range dropdown with product presets and a custom range, and a view menu; active filters as removable chips with Clear all; on narrow bars the time range and then the views move into the Filters menu, and phones get a bottom sheet. Values live in the URL query and apply as Inertia partial reloads. Supersedes `data-table-toolbar`. Apps merge the new `filterBar.*` locale keys; every repo re-syncs the standards.
- Fleet standards F36–F46 from the standards-adoption audit of 2026-11-29 (#315), each with its template and a static check in `check-conventions.mjs` where the shape can be checked. **Staged adoption:** F36–F45 only warn until a repo lists them in `conventions.adopted`, and fail everywhere from 2027-03-01, so a pin bump never fails on a convention it did not adopt. F37, F38 and F40 are legal and _required before the first stable release_ (the fleet's definition, `0.8.0` included); `--all` lists them earlier. **F36** SLSA build provenance (operators verify with `--signer-workflow`, since the certificate names app-ui's workflow, not the caller): `release-sbom.yml` now runs three jobs (inventory and `git archive` source archive with read-only contents, signing with only `id-token` / `attestations: write` via `actions/attest` v4.2.2, publishing with only `contents: write`), never replaces an asset with other bytes, and verifies the copies downloaded back from the release against the reusable signer workflow (`--signer-workflow qiick-io/app-ui/.github/workflows/release-sbom.yml`, the tag and its commit) and each inventory against its SBOM attestation; inventories get a stable serial number, which `actions/attest` requires; **the calling job must grant `contents`, `id-token` and `attestations: write`** when its pin is bumped. **F37** GDPR records of processing, privacy by default and the `<Package>Exporter` contract mirroring the erasers, with stores marked `provided` (Art. 20) or `observed` (Art. 15 only). **F38** Cyber Resilience Act support-until date per supported line and security-update policy (`templates/SECURITY.md`). **F39** OpenAPI 3.1: conformance C26 reads the top-level 3.1.x version, picks the `resources/openapi/*-v<N>` file of the API version under test, honours path and operation `servers`, and fails on a documented operation no route serves. **F40** EAA / EN 301 549 accessibility statement and EU AI Act Art. 50 transparency statement. **F41** CVE for every advisory under the CNA counting rules, the security-release procedure, and `check-repo-settings.mjs` reports CVE-less and unreadable advisory lists. **F42** OWASP API Security Top 10 2023 and 2025 CWE Top 25 traceability page (GitHub table syntax, private advisory references for sensitive gaps). **F43** `GOVERNANCE.md`, Contributor Covenant 2.1 `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`; the OpenSSF Best Practices badge is checked in review. **F44** REUSE / SPDX: `templates/REUSE.toml` (`closest` precedence) and the reusable `reuse.yml` (REUSE image pinned by digest). **F45** Conventional Comments in reviews and the Diátaxis docs index. **F46** periodic cross-review by two model families. Every repo re-syncs; per-repo adoption is tracked in #319.
- Fleet upgrade robustness (issue #296, from the Excubia Laravel Cloud deploy on 2026-11-27; clear-first redesign after the #301 reviews): **F35** (separately divergible from F18) and the distribution rules require every product's `<app>:upgrade` to never trust a config cache it did not build — clear first (no fingerprinting), re-check before migrate, refuse a worker that booted from a recreated cache, resolve the target from CLI `--env` / process `APP_ENV` only (never the cached environment name), **never rebuild** `config:cache` inside upgrade (the deploy pipeline's `optimize` / `config:cache` does, with `APP_ENV` set in the real process environment and the effective target verified after caching), preserve child exit codes, never relay child stdout/stderr and never write child log files (step name + exit only), then `queue:restart`. Shared helper: [`standards/php/upgrade/`](standards/php/upgrade/) (plus `clear-config-cache.php`; `APP_CONFIG_CACHE` is a temporary bypass only). F2 requires package `:check` failures from existing data to print the exact fix command and `UPGRADING.md` to list the pre-deploy clean-up.
- List page rules from the Excubia exceptions review ([`docs/list-page.md`](docs/list-page.md), #298): `DataTableToolbar` keeps search left and filters right in one row and moves `collapsibleFilters` into a **Filters** popover with the active count when the row does not fit (measured, never wrapping at random); `DataTable` `columnPinning` pins the checkbox and primary column left and the actions right with native `position: sticky` (theme: opaque cells, row tints, edge shadow only while scrolled); `DataTableRowActions` replaces bordered row-action groups with ghost icon buttons shown on row hover or focus and always on touch. `InboxSavedViews` now uses the segmented control's bordered selected style. `docs/charts.md`: a key numbers row is full or absent, never a lone tile. Apps re-pull `data-table`, `data-table-toolbar`, `inbox-list`, `api-key-list-row` and `theme`, and merge the new `dataTable.*` locale keys.
- Standards F34 adds the OWASP ASVS 5.0 Level 2 register and checks all 253 requirements, including a linked issue for every Gap. The shared UI workflow adds WCAG 2.2 AA target-size and focus checks with a manual review template (#295).

- Page text and card grid rules ([`docs/page.md`](docs/page.md#page-text), [`docs/dashboard.md`](docs/dashboard.md#card-grids)): no intro paragraphs under page and card titles, an explanation sits behind the new registry `info-hint` (info icon and popover); cards in a row share its height, and a card's table scrolls inside the new `card-table-scroll` (sticky header) with a fixed maximum height or filling the row. From the Excubia production review (#285).
- Chart and KPI pattern ([`docs/charts.md`](docs/charts.md), core): registry `kpi-tile` (delta coloured by what the change means, `kpiDeltaOf()`, 30-day `sparkline`), `segmented-bar` for compositions instead of pie or donut charts, `time-series-chart` (metric switch, series toggles with totals, loading and empty states), `entity-bar-chart` and `chart-data-table`; theme tokens `--chart-critical` … `--chart-skipped`, a fixed semantic palette checked by `a11y:contrast`. The playground's `#/dashboard` rebuilds the Excubia project overview. Apps re-pull `@qiick/theme` for the tokens; the `standards/rules/ui.md` pattern table gained the page, so every repo re-syncs (#282).
- Registry `role-picker` and the role model of `docs/roles-and-permissions.md` (decision 2026-11-26): super-admin is exclusive (the picker clears and disables the other roles; laravel-access `ExclusiveSuperAdminRoleRule` on the server), permissions add up across the other roles, human labels instead of slugs, and a super-admin's API keys reach every permission of `PermissionEnum` within their scopes (`isWithinOwnerCeiling()`).
- Conformance C77 checks that a real product policy grants its super-admin exception to a web session and denies it to a scoped API actor for the same user. Products with `usesLaravelAccess` add `policySuperAdminDecisions` to their conformance hooks on their next standards sync. See the [access-package checks](standards/CONFORMANCE.md#access-package-checks-c71c75-c77).

### Changed

- **Breaking** package matrix: PHP 8.4 is the fleet minimum (maintainer decision of 2026-12-01), so `standards/package-matrix.json` drops PHP 8.3 and the lowest pull request cell becomes `PHP 8.4 Laravel 12 lowest`. `laravel-audit` no longer needs its `exclude-php-versions: '["8.3"]'` input and must drop it when it bumps its pin, because an exclusion outside the shared matrix fails the export. Packages bump their `package-matrix.yml` pin; a required check `PHP 8.3 …` must be replaced by the maintainer. Every repo re-syncs the standards.
- Fleet convention F8: every date column is `dateTime`, past events included (`created_at` / `updated_at` as explicit non-null `dateTime`, `softDeletesDatetime()`), instead of MySQL `TIMESTAMP`, which ends in 2038 (pre-RC freeze decision 5); the conformance harness's green schema follows it and the NO PAD collation below.
- Fleet convention F8: case-exact identifiers use the binary NO PAD collation on MySQL (`utf8mb4_0900_bin`) and MariaDB (`utf8mb4_nopad_bin`), never the PAD SPACE `utf8mb4_bin` (pre-RC freeze decision 4, laravel-oidc#166). Every repo re-syncs the standards.
- Code rules: the naming decisions of 2026-11-29 (#317): every class kind keeps its role suffix (`Service`, `Action`, `Event`, `Enum`, `Trait`, `Middleware`, `Command`, `Contract` for interfaces; only models are bare nouns), the spelling is `organisation`, names are descriptive (no cryptic abbreviations or internal codes), and comments never cite private design docs. Every repo re-syncs.
- Shell: the sidebar version line is `v<version> · <build>`, with the build ID from `APP_BUILD`, then a build-time `bootstrap/cache/build.json`, else nothing; never `vdev` in production ([shell.md](docs/shell.md)).

### Fixed

- Conformance C2 accepts the nullable `principals.organisation_id` column required by Laravel Access and probes that the database refuses organisation-scoped principals without an organisation (#355). Excubia and Signaculum need the updated standards pin and a re-sync. Signaculum removes its C2 divergence in the same update.
- `app-shell`: the sidebar keeps the state the user last chose across client-side visits. Pages wrap themselves in the layout, so each visit remounted the `SidebarProvider` with the new page's `sidebarOpen` prop, and a prefetched page or a history entry carries the value from when it was fetched: collapse after hovering a sidebar link, click it, and the sidebar came back expanded (and the other way round). The shared prop now only sets the state on a full page load. Apps re-pull `app-shell` (#340, from the Excubia production report of 2026-12-01).
- `pr-title.yml`: commitlint accepts the `security` type the git rules list, next to the conventional types; a `security(deps): …` title no longer fails `pr-title / commitlint` (#312).
- `drawer`: a drawer opened from a plain button (controlled `open`, no `DrawerTrigger`) returns focus to that button when it closes, instead of `<body>` (WCAG 2.4.3; from excubia-app#422).
- `grouped-view-tabs`: a sub-menu trigger that names the open view ("Issues: Findings") shows that view's count and severity, not the group's sum (from excubia-app#426).
- `secret-once-dialog` drops its own copies of the secret (the acknowledged and copied state) as soon as the app clears it, so the same value shown again starts unconfirmed; without the Clipboard API, Copy selects and copies from the secret field itself. `clipboard`: `copyTextToClipboard()` takes an optional source field for the `execCommand` fallback, needed inside a focus trap where a textarea appended to the body cannot take focus (#256).
- `api-key-scope-picker` uses a labelled native select for No access, Read and Write, and explains when access is unavailable. Re-add the picker to pull its `@qiick/native-select` dependency and merge the new `apiKeys.scopes` locale keys (#266).

### Upgrade notes

- **Products with conventions enabled.** Before bumping the standards pin, fill `docs/asvs.md` or record an approved F34 divergence with `reason`, `decision` and `review_by` under `conventions.divergences`. The sync creates an empty register when the file is absent, and standards drift fails on its unassessed rows. Re-sync the standards pack after the bump.
- **Products with a UI.** Re-sync the UI standards. Use the optional `wcag22-test` input to run the product's browser scenarios and record results for the shared checks. Follow the [WCAG 2.2 browser checks and manual review template](docs/accessibility.md).
- **Selection controls (F50, #413).** Install `@qiick/combobox` for time zones and other long lists; replace short `NativeSelect` with `@qiick/select`; re-add `dropdown-menu` (check-mark radio item) and `text-preferences` if installed. F50 fails on remaining `<select>` / `NativeSelect` outside `native-select.tsx` and `grouped-view-tabs`. Record further exceptions under `conventions.divergences.F50`.
- **UI gap rules (#409).** Re-sync the standards pack so product guidance under `.qiick/standards/` (and `docs/agents/` where present) picks up the new UI/API behaviour rules. Pull `@qiick/use-debounced-search` **and re-pull `@qiick/filter-bar`** (its `useFilterBarVisit` now accepts the `AbortSignal`), then wire FilterBar search through them (seed `initialSearch` from the URL `search` param, pass the signal as the second argument to `visit` so Inertia cancels, 300 ms / 2 characters). Pull `@qiick/external-link` for docs/external URLs and merge the new `a11y.opensInNewTab` locale key (en / it / de) **and** the updated `userMenu.buildCommit` string that already includes the new-tab notice. Re-pull `@qiick/format` (relative time is numeric-only; `formatMoney` keeps exact cents on decimal strings), `@qiick/clipboard`, `page-empty-state`, and where installed `nav-user`, `sources`, `chat-attachment-file` and `api-key-list-row` (pass `timeZone` into `useApiKeyColumns`; noopener + new-tab disclosure on source and attachment anchors). Pass the user’s IANA zone into date display helpers; list timestamps are not browser-zone-only. Align public API list endpoints with the documented query params, `Idempotency-Key` on retryable writes, and `Retry-After` on 429. The sentence-case and external-link scripts gate app-ui registry sources only unless you pass an explicit path; product locales may pass `--allow=United States,…` for proper-noun exceptions.

## [0.15.0] - 2026-11-26

### Added

- Standards: personal data erasure ([`standards/rules/erasure.md`](standards/rules/erasure.md), decision 2026-11-24). PHP repos get the standard: the same-shape `<Package>Eraser::erase()` and `ErasureReport`, the rules, the per-branch product orchestrator with its resumable `erasure_requests` row, and the product duties. Packages that opt in with `"erasure": true` (in the PR that adds their eraser) get the `tests/Erasure/` suite (E1–E14) with a repo-owned `fixture.php` that starts red until the package implements it; a `"package": true` repo that has set neither `true` nor `false` gets a standards-check warning, which becomes an error once its `CHANGELOG.md` has a stable 1.x section (the 1.0 release gate); `"erasure": false` counts only with an `"erasureExemptReason"`. The suite does not trust the fixture: E3b reads the table inventory from the migrated schema and fails on a seeded value in an `other` column, E3/E9/E10/E12/E13 fail when there is nothing seeded to check, E8 proves the event waits for the caller's commit, E9 injects the failure at the last write, E5 proves both modes, E7 searches for the user key too, E3 and E12 check every value `seed()` wrote into a personal column, on the package's connection and on the declared extra connections (classified like its tables), and the declared disks, a `retained` column may keep a value as seeded, or cleartext, only when declared and reported as `cleartext:<table>.<column>`, E3 also scans every column, of any class and on every declared connection, for a seeded value moved or embedded after the run, E3b refuses system-versioned personal tables on MariaDB, E5, E6, E9 and E10 compare rows on every declared connection, declared files by content and declared cache entries, E7 runs in both modes and organisation-scoped and searches for every value `seed()` wrote, E10, E12 and E13 run in both modes, E12 refuses a scoped table that is not classified, cache entries are declared per store, the standards check requires `"php": true` with the opt-in and a CI step `node tests/Erasure/run.mjs`, which runs the suite by path and fails unless every check passed, so a `phpunit.xml` exclusion cannot skip it, the harness runs on PostgreSQL 17 and MariaDB 11.4 as the package matrix pins, E2 requires the event for an empty subject, E11 rejects whitespace-only identifiers, and opting out removes the managed suite, and every report lists the package's `cache:<name>` stores. Names follow the fleet conventions: `SubjectErasedEvent` (F5) and `OrganisationScopeUnsupportedException`. The suite is proved RED/GREEN against a reference eraser in the conformance harness. Every PHP repo re-syncs on its next pin bump without turning red (#225).
- Standards: every foreign key is served by an index (fleet convention F8): its columns lead an index, unique index or primary key of its table. Conformance C76 checks it in products on the migrated database (`SchemaInspector::foreignKeysWithoutIndex()`); packages, whose test suites exclude the app-scoped conformance suite, get a repo-owned `tests/Feature/ForeignKeyIndexTest.php` that runs the same code under the package matrix (SQLite, MySQL, MariaDB, PostgreSQL), and F8 fails a package with foreign keys and no such test. The harness proves C76 on SQLite, PostgreSQL, MySQL and MariaDB (MariaDB added to the harness CI matrix); its green fixture gained the three indexes it lacked (#244, #247).

### Fixed

- Conformance C3: the fixture user is created with the factory of `conformance.userModel`, or by a new `fixtureUser` hook when the model has none, instead of a raw minimal `users` row that failed on products with extra NOT NULL columns (excubia's `first_name`). The harness proves all three paths on PostgreSQL, MySQL and MariaDB (#249).

### Upgrade notes

- **Every repo:** bump the three pins to `v0.15.0` and re-sync the standards pack. PHP repos get the new rule page `rules/erasure.md`; nothing turns red on the sync alone.
- **Composer packages, erasure (#225):** decide `"erasure": true` or `"erasure": false` (with `"erasureExemptReason"`) in `qiick-standards.json`; until then the standards check warns, and from the first stable 1.x section in `CHANGELOG.md` it fails. A package that opts in needs `"php": true`, extends its test case into `tests/Erasure` in `tests/Pest.php`, writes `tests/Erasure/fixture.php`, and adds the CI step `- run: node tests/Erasure/run.mjs` (a line of its own, no `continue-on-error`, `if:` or custom `shell:`) to the job that runs Pest. When `qiick-standards.json` lists `requiredChecks`, one of them must be exactly that job's name.
- **Composer packages with foreign keys (#244):** add `tests/Feature/ForeignKeyIndexTest.php`, which F8 requires once the repo has adopted the conventions, and index every foreign key that lacks one; in a pre-1.0 package fold the index into the `create_…` migration.
- **Products (#244, #249):** conformance C76 fails on a foreign key without an index. C3 now builds its fixture user with the factory of `conformance.userModel`; a user model without a factory sets the `fixtureUser` hook in `tests/Conformance/hooks.php`.
- Before `1.0.0` a minor may include behaviour that would be major later; this release does not rename registry props or tokens.

## [0.14.0] - 2026-11-25

### Added

- Registry: `secret-once-dialog`, the show-once secret dialog generalised from `api-key-secret-dialog` (not dismissible until the user confirms they stored the secret, read-only field with Copy, live-region announcements) for every secret shown once, such as a webhook signing secret the sender generates (Standard Webhooks). `api-key-secret-dialog` now wraps it and keeps its props, wording and `data-test` hooks; new `secretOnce.*` locale keys in en, it and de. Apps that installed `api-key-secret-dialog` re-add it to pull the new dependency (#241).

- CI: adds a shared Laravel / PHP compatibility matrix and database service list for qiick Composer packages. The reusable `package-matrix.yml` exports the canonical JSON so package workflows can keep their existing test jobs and required check names while consuming it with `fromJSON`. Packages can exclude unsupported PHP versions (for example, `laravel-audit` excludes PHP 8.3); the shared database targets are SQLite, MySQL 8.4, MariaDB 11.4, and PostgreSQL 17. Docs: `docs/package-matrix.md` (#212).

- Standards: the fleet conventions F1–F11 and F14 (decision of 2026-11-24) in a new rule page `standards/rules/conventions.md`, synced into every PHP repo: published config with nested defaults and fail-fast validation, `<package>:check`, off means off, no static state, `*Event` names, `<package>:<verb>` commands with `--dry-run`, env prefix, standard columns, retention, log keys, one error shape. `standards/scripts/check-conventions.mjs` checks them statically from the standards drift check, only in repos whose `qiick-standards.json` has a `conventions` object; exceptions are `conventions.divergences` with reason, decision and review date. `standards/error-codes.json` is the fleet registry of machine `error` codes (#227).

- Standards: package dependency register in `docs/dependencies.md`, with a template and standards-drift coverage check for every runtime `composer.json` `require` entry. Affects Composer packages on the next standards pin bump and re-sync; fill in the generated register (#226).

- Standards: the fleet conventions F12, F13 and F15–F18. F12 (the same files in every package), F13 (release order) and F18 (one product structure, with the fleet beta checklist taken from signaculum-core) join `rules/conventions.md` and the static checks; adopting the conventions writes `docs/public-api.md` and `docs/security-checklist.md` (packages) or `docs/beta-readiness.md` (products) once. A new rule page for every repo, `rules/repository.md`, holds F15 (settings and action pins), F16 (labels and project) and F17 (agent rules: CI watchers at most every 3 minutes, no `pkill`, read the `.env` before `migrate`, only your worktree's database, `gh` as the maintainer's account). `scripts/check-repo-settings.mjs` compares every public `qiick-io` repo with `standards/repo-settings.json` through `gh api` (#228).

- CI: the package matrix has a `pr` and a `full` variant. On a pull request `package-matrix.yml` plans from the changed files (docs only: nothing; otherwise the highest PHP / Laravel cell; the lowest cell for `composer.json` or `src/`; the server databases for database code; mutation on the changed classes) through the new outputs `variant`, `docs-only`, `run-databases`, `mutate-scope` and `mutate-classes` (a class the PR deleted is never mutated); push, nightly and manual runs take the full matrix. With `"package": true` the standards check also requires the plan's signals, `cancel-in-progress`, a nightly `cron` and an issue on a failed nightly run, and fails a job that skips itself on the plan instead of its steps, since its required check would never report (#231).

- Standards: security and data safety, fleet conventions F19–F23, in a new rule page for every repo, `rules/operations.md`. F19 `SECURITY.md` and GitHub private vulnerability reporting (16 of 19 policies sent reporters there; it was on in 3 repos); F20 `docs/runbooks/secrets.md` listing every secret of `.env.example` with rotation and an "After a leak" section; F21 expand / contract after the first stable release, checked by `migrations-frozen.sh` through `standards/scripts/check-expand-contract.mjs` (`// contract: <column> unused since vX.Y.Z` or `// expand-safe:`); F22 `docs/runbooks/backup.md` with a restore drill at most 92 days old once a product is stable; F23 signed release tags, created locally with `git tag -s` and verified by the new reusable `signed-tag.yml` (`signed-tag / verified`), which app-ui runs on its own tags (every fleet tag was lightweight). Adopting the conventions writes both runbooks in products; `check-repo-settings.mjs` reports private vulnerability reporting; app-ui gets its `SECURITY.md` (#235).

- Standards: the second part of the second block, fleet conventions F24–F30, with static checks in `check-conventions.mjs`. In `rules/operations.md` (retitled "Security, data and operations"): F24 supply chain (`composer audit` and `npm audit` in CI, Dependabot for every ecosystem, lock files in products, build provenance for pushed images), F26 observability with Excubia (`qiick/excubia-core` required, `excubia.json` without a token, `excubia:check` scheduled, `/health/live` and `/health/ready`), F29 privacy (`docs/privacy.md`) and F30 runbooks (`docs/runbooks/deploy.md` with a rollback, `docs/runbooks/incident.md`). In `rules/conventions.md`: F25 strict Laravel (boot calls in products, `Http::preventStrayRequests()` and `Process::preventStrayProcesses()` in every PHP repo's tests), F27 public APIs (path versions, OpenAPI with a test, `Deprecation` / `Sunset` before a version ends) and F28 UI quality (`ui-quality.yml`, drift and browser tests). Adopting the conventions writes the privacy page and the deploy and incident runbooks in products (#234).

### Fixed

- `check-repo-settings.mjs` (F16) reads a repo's project link from the organisation projects' `repositories` too: a repository's own `projectsV2` field stayed empty for repos linked with `gh project link`, so linked repos were reported as unlinked (#239).

- Conformance C75 (AC17): require nullable `user_groups.organisation_id`, non-null `is_instance`, and the XOR constraint (`is_instance` true only with `organisation_id` NULL), matching qiick/laravel-access#8. Externa 1.x keeps the columns unused and stays green (#223).

### Changed

- Docs: `docs/package-matrix.md` says to update a package's required checks before it adopts the reduced pull request matrix, so a check that no longer reports never blocks a merge (#238).
- CI: superseded pull request runs are cancelled (#232).

### Upgrade notes

- **Every repo:** bump the three pins to `v0.14.0` and re-sync the standards pack. The new rule pages (`rules/conventions.md`, `rules/repository.md`, `rules/operations.md`) arrive with the sync.
- **Conventions F1–F30 are opt-in:** `check-conventions.mjs` runs only in repos whose `qiick-standards.json` has a `conventions` object. Adopting them writes the docs and runbooks listed above once; declare anything not yet met in `conventions.divergences` with reason, decision and review date.
- **Composer packages:** fill in the generated `docs/dependencies.md` register (#226). Before switching to the `pr` variant of `package-matrix.yml`, update the repo's required checks (#238).
- **PHP apps using `qiick/laravel-access`:** C75 now requires the `user_groups` instance / organisation XOR (#223).
- **Apps with `api-key-secret-dialog`:** re-add it (`npx shadcn add @qiick/api-key-secret-dialog --overwrite`) to pull `secret-once-dialog`; its props are unchanged (#241).
- **Release tags are signed from this version (F23):** `signed-tag / verified` runs on app-ui tags.
- Before `1.0.0` a minor may include behaviour that would be major later; this release does not rename registry props or tokens.

## [0.13.0] - 2026-11-22

### Added

- Conformance C71–C75 (`usesLaravelAccess`): laravel-access review AC13–AC17 — `events_enabled` + resolver clear, Spatie team UUID helper, expired membership, UUID-only access activity properties, package group-table shape with no Spatie-table alterations. Skipped until the product sets the flag. RED/GREEN proofs in the harness (#217, #219).

### Fixed

- Conformance C71–C75 re-review nits (#219 / #218): C75 Spatie allowlist is bidirectional (missing columns, type changes, dropped required uniques go red); C71 probes `Gate::before` at runtime against a Spatie-shaped non-user actor; migration scan catches sprintf / concatenation ALTER and intervening-statement `Schema::table($var)`; documents that a probe which only `$probe->pass()` after `instanceof` stays green.
- Conformance C71–C75 review hardenings (landed with #217): C75 verifies the migrated Spatie schema against a column allowlist (catches `Schema::table($var)` / `ALTER TABLE`) and keeps the migration scan as an extra signal (variable assignment, raw DDL, comment strip); C71/C73/C74 require `ConformanceBehaviourProbe::pass()` so empty no-op hooks stay red; C71 also asserts `register_permission_check_method === false` and `assertApiActorDeniedSuperAdmin`; C75 asserts `user_groups.name` unique and `expires_at` / `user_id` / `role_id` indexes.
- Conformance runner gaps from fleet re-reviews (#216 / #208, #209): C3 creates a real fixture user; every check (C37 included) runs in its own transaction/SAVEPOINT so a PostgreSQL abort cannot blind later checks; C37 asserts for real and goes red when a declared hook is a no-op; C10 rejects cascade on `api_keys.owner_id` and `principals.user_id`; C11 requires `previous_key_valid_until` as dateTime; C26 matches exact path+method pairs and honours the OpenAPI `servers` prefix; C29/C4/C5 skip only when `permission.teams` is really off and go red when teams are on with a wrong declaration or `team_foreign_key`; C2 requires `principals.organisation_id` NOT NULL with organisations and accepts `principals` as `membershipTable`. Affects every PHP app on the next pin bump and re-sync.

### Changed

- Docs: `docs/api-keys.md` and `docs/api.md` align with the 2026-11-19 decision and `qiick/laravel-api-keys` v0.1.0 — token `{product}_{live|test}_{id}{secret}`, full-token SHA-256, `api-keys.rotation_grace_hours` (max 168), and `403 ip_not_allowed` (#214).

### Upgrade notes

- **Every PHP app:** bump the three pins to `v0.13.0` and re-sync the standards pack. The conformance runner fixes in #216 and the C71–C75 hardenings in #217/#219 ship with this tag; adopt or declare divergences for any new red check.
- **Apps adopting `qiick/laravel-access`:** set `conformance.usesLaravelAccess: true`, keep `permission.events_enabled` true and `register_permission_check_method` false, implement the proved hooks (`assertRoleDetachClearsResolver`, `assertApiActorDeniedSuperAdmin`, `assertExpiredMembershipGrantsNothing`, `assertAccessActivityUuidOnly`) so they call `$probe->pass()` after exercising the real path, and ensure Spatie tables match the bidirectional allowlist.
- Before `1.0.0` a minor may include behaviour that would be major later; this release does not rename registry props or tokens.

## [0.12.0] - 2026-11-20

### Added

- Standards: fleet conformance suite (`standards/php/conformance/`, synced to `tests/Conformance/`). Every core-hardening decision ships with a check id (C1–C37): schema/behaviour/config/file, divergences with `reason` / `decision` / `review_by`, product hooks in repo-owned `hooks.php`, and RED/GREEN proofs in `standards/php/conformance-harness/` (SQLite, PostgreSQL, MySQL). Reusable `.github/workflows/conformance.yml` runs the suite on PostgreSQL 16 and MySQL 8.4. Catalogue: `standards/CONFORMANCE.md`. Binding decision 2026-11-20. Affects every PHP app on the next pin bump: sync, fill `qiick-standards.json` → `conformance`, implement hooks or declare divergences, call the workflow.
- Registry item `record-id`: `RecordId = string | number`, the shared record-id type of the items that hold records (`paginated-multi-select`, `chat-pinned-bar`, `user-avatar`, `user-hover-card`, `nav-user` / `user-info`, `files-grid`, `api-key-list-row`, `avatar-tone`). Ids from UUID APIs and legacy numeric ids both work; equality is strict, so `'7'` and `7` stay different records and no item coerces an id with `Number()` / `parseInt()` (fleet decision 2026-11-20). The item is pulled in as a registry dependency wherever it is used.
- Component tests with Vitest for `PaginatedMultiSelect`: selecting, deselecting and round-tripping the exact id, for UUID strings and numbers, including single-select. This is the first React component test in the repo; `npm test` now runs them after the script tests.

### Changed

- Docs: API responses expose record ids as UUID strings, not a bigint plus a `uuid` (`docs/api.md`); `docs/forms.md` documents `RecordId` and strict equality for the record-bearing items.

### Upgrade notes

- Every app with the affected items: re-pull them (`npx shadcn add @qiick/<item> --overwrite`); `record-id` installs as a dependency. Props that took `number` now take `RecordId`: existing numeric values compile unchanged, and UUID strings from API resources can be passed without a fork. Do not convert between the two before passing them: identity is strict.

## [0.11.0] - 2026-11-20

### Changed

- Standards: migrations freeze only at the first **stable** release (`vX.Y.Z` with no pre-release suffix). Until then `migrations-frozen.sh` prints that migrations are editable and exits 0 (ignoring `origin/main`, beta/rc tags and any `.frozen` baseline); after a stable tag it compares against the latest stable tag plus `origin/main` and `.frozen` as before. The code contract says to edit `create_` migrations and fold add/alter into them before 1.0; betas warn that an upgrade may need a fresh database. Decision 2026-11-20. Unblocks products still on betas that need to fix schema in place (instituta-core tenancy create_ on develop, signaculum-core folding its week of migrations, excubia-app despite dogfood production). externa-core (1.x) stays frozen. Affects every PHP app on the next pin bump.

### Added

- Standards: graphify agent rules in every product's `qiick-standards` block (`standards/rules/graphify.md`: query/path/explain first, `GRAPH_REPORT` only for broad review, `graphify update .` after code changes, AST-only). The standards check fails when `.gitignore` does not ignore `graphify-out/`, when any `graphify-out/` path is tracked, or when `.gitattributes` contains `merge=graphify` (local hooks only). `new-product` ensures the ignore line. Affects every repo on the next pin bump and re-sync: add `/graphify-out/` to `.gitignore` if missing; externa-core must drop its duplicate `## graphify` section outside the block when it adopts the pack version.
- Standards: a ratchet over Google Chrome's `legacy-scan` (`modern-web-guidance`, Apache-2.0, published by the Chrome team, no dependencies). The scanner finds legacy web platform patterns but always exits 0, findings or not, so there is no gate until one is written: `standards/scripts/check-legacy-web.mjs` is it, and a ratchet rather than a wall, because the fleet already carries findings and the scanner itself calls them provisional (deterministic rules for 38 of about 200 guides, a fifth of the corpus). Each repo commits what it carries in `legacy-scan-baseline.json` and only a new finding fails; a fixed one must be removed from the baseline (`--update`). Findings are keyed by **rule and file, never by line**, so an edit above a finding does not churn the baseline. The scanner version is pinned in the script (`modern-web-guidance@1.0.1`) and recorded in each baseline, since `@latest` would turn every repo red the day Chrome adds a rule; bumping it is its own PR. It runs as a step in each repo's existing lint job, never a job of its own (GitHub bills per job, rounded up to the minute). Seeded today: externa-core 15 findings, excubia-app 10, app-ui 7, the Next and Nuxt starters 0. Five of app-ui's seven are in registry components the products install (`use-autosize-textarea`, `command-palette`, `confirm-destructive-dialog`, `keyboard-shortcuts`), which is why excubia-app carries the same ones. Affects every repo with `frontendRoots`: re-sync to get `scripts/check-legacy-web.mjs` and the baseline seed, run it once with `--update`, and add the step to the lint job.

## [0.10.0] - 2026-11-18

### Changed

- Shell: the notifications bell goes in the **sidebar footer**, right above the user menu, instead of the sidebar header. That is where externa-core and instituta-core already have it, and since v0.9.0 the ⌘K search sits in the page header, so nothing is left for the bell to sit next to (`docs/shell.md`, `docs/notifications.md`). Upgrade: apps that have the bell in `SidebarHeader` (excubia-app) move it into `SidebarFooter`, before `NavUser`.

### Added

- Pattern page `docs/api-keys.md`: the API key baseline every product implements (storage columns, the `<resource>:(read|write)` scope vocabulary with `write` implying `read`, show-once secret, rotation with a grace window, immediate revocation, activity log, expiry notice, `last_used_at`, fail-closed errors) and the screen. Registry items `api-key-scopes`, `api-key-scope-picker`, `api-key-form`, `api-key-secret-dialog` and `api-key-list-row`, with `apiKeys.*` keys in `en` / `it` / `de` (#171).
- Standards: a size tripwire for god components. `max-lines` (600) and `max-lines-per-function` (300), lines of code without blank lines and comments, join the ratcheted rules in `.oxlintrc.standards.json` and `qiickRatchetedRules()`; generated Wayfinder output and `components/ui` are excluded. The function limit is measured, not guessed: across the four products' 6,922 functions p95 is 122 lines and p99 351, so 150 would baseline 283 functions while 300 baselines 93, 58 of them in files under the file limit. Seeded today: externa-core 18 files and 45 functions, excubia-app 6 and 21, instituta-core 2 and 17, signaculum-core 1 and 10. The code standard gains a Size section (`standards/rules/code.md`). Affects every repo: re-sync (the Size section is in the `AGENTS.md` core). Apps also add `eslint/max-lines,eslint/max-lines-per-function` to the `--rule` list of `lint:standards` (a rule missing there is never checked), then run it once with `--update` to seed `qiick-lint-baseline.json`.
- Drift check: coverage, not only fidelity (#172). `scripts/check-drift.mjs` reads `requiredItems` and `divergences` from the app's `qiick-standards.json` and fails on a required item that is neither installed nor declared a divergence, and on a divergence whose item is installed, is not required or has no reason. Before, an app that built its own screen instead of installing the item stayed green. Nothing changes for an app without `requiredItems`; the required list per product is still to be decided.
- Registry item `segmented-icon-item` (`SegmentedIconItem`): an icon-only segment of a segmented control with its name in a tooltip and as the `aria-label`. It sets the toggle's `data-state` from `isActive`, since a tooltip trigger around a `ToggleGroupItem` replaces it and loses the selected style. `docs/page.md` (segmented filters) and the playground Users screen use it.

### Fixed

- `app-shell`: the sidebar toggle's hover background and focus ring were cut at the header's left edge (a `-ml-1` inside an `overflow-hidden` row); only the breadcrumbs clip now. The toggle and the `leading` icons sit flush, spaced by their own padding.

## [0.9.0] - 2026-11-17

### Upgrade notes

- **Every repo:** bump the three pins to `v0.9.0`.
- **Every repo:** re-sync the standards on the next pin bump; the optional catalogue gains `timeline`. Nothing changes for an app that does not adopt it.
- **Adopting `timeline`** (first: excubia-app's upgrade plan, excubia-app#333): add `"timeline"` to `patterns` in `qiick-standards.json`, re-sync, then `npx shadcn add @qiick/timeline` (it pulls `badge`, `button`, `collapsible` and `separator` when missing) and merge the new `timeline.*` keys into `en` / `it` / `de`. Map each plan step to a `TimelineStep` (title, status, description, chips) instead of rendering it as one sentence.
- **Apps with the command palette** (excubia-app, instituta-core): `npx shadcn add @qiick/app-shell @qiick/command-palette --overwrite`, merge the new `a11y.collapseSidebar` / `a11y.expandSidebar` keys into `en` / `it` / `de`, and move `CommandPaletteTrigger` from the header actions to `AppSidebarHeader`'s new `leading` prop (in `layouts/app/app-sidebar-layout.tsx`).

### Added

- Optional pattern **timeline** (#156): the `timeline` item.
    - `Timeline` renders ordered steps as an `<ol>` on a vertical connector line: a number or icon marker, a status badge with icon and text (`done`, `current`, `pending`, `warning`, `blocked`, on the status badge variants), a title, an optional description, optional chips (`label`, `value`, or a change `previousValue → value`) and an optional count. `default` and `compact` density.
    - Past `visibleChipCount` (default 6) the chips fold behind a "Show N more" `Collapsible` button with `aria-expanded`; `lib/timeline.ts` decides the fold (never "Show 1 more").
    - Page: `docs/optional/timeline.md`. Listed in `standards/patterns.json`. New `timeline.*` locale keys.

### Changed

- `command-palette`: `CommandPaletteTrigger` is a search icon with a tooltip (name and ⌘K) instead of a search-field-shaped button; it goes in the header's `leading` slot right after the sidebar toggle, so the right side stays free for page actions (#157).
- `app-shell`: `AppSidebarHeader` takes a `leading` slot for icon controls after the sidebar toggle; the toggle has a tooltip saying "Collapse sidebar" / "Expand sidebar" with ⌘B / Ctrl+B. The playground shell shows both.

## [0.8.0] - 2026-11-17

### Upgrade notes

- **Every repo:** bump the three pins to `v0.8.0` and re-sync the standards. The local-development rule no longer names Herd. Repos then take PHP from `PATH` / `PHP_BINARY` and the Vite HTTPS certificate from `VITE_DEV_SERVER_KEY` / `VITE_DEV_SERVER_CERT`, and run Reverb with `php artisan reverb:start`. Check any script that hard-codes a Herd path.
- **Apps with list pages** (excubia-app, externa-core, instituta-core): run `npx shadcn add @qiick/page-layout --overwrite`, and merge the new `common.pageOf` key into `en` / `it` / `de`. Pass `currentPage` / `lastPage` to `TablePagination` when the page has them; without them it reads the links as before.
- **Optional:**
  - add `menubar`, `navigation-menu` or `resizable` when a screen needs them (`resizable` brings `react-resizable-panels`);
  - adopt the optional `sidebar-nav` pattern: add it to `patterns` in `qiick-standards.json`, re-sync, then `npx shadcn add @qiick/sidebar-nav`.

### Added

- Registry: the last shadcn primitives the registry lacked, `menubar`, `navigation-menu` and `resizable` (new dependency `react-resizable-panels` for `resizable`).
- Optional pattern **sidebar-nav** (`docs/optional/sidebar-nav.md`, registry item `sidebar-nav`): nav items with children as a collapsible or always-open submenu, a dropdown beside the icon in the icon-only sidebar, folding sections and a folder tree, from the shadcn sidebar blocks.

### Fixed

- `page-layout`: the list pagination no longer overflows at large page counts (#150). Page numbers come from a compact window (first, last, current ±1, ellipses; at most seven numbers, `paginationWindow` in the new `lib/pagination-window.ts`) instead of Laravel's own window; page buttons widen with longer numbers; numbers and the row counter follow the UI language's number format; below `sm` the numbers give way to "Page 3 of 120" (new key `common.pageOf`). `TablePagination` takes optional `currentPage` / `lastPage`; without them it reads them from the links as before.

### Changed

- Standards, local development: no longer names Laravel Herd as the one tool. Any local PHP environment (Flock, Herd, Valet) serves `<app>.test`; repos take PHP from `PATH` / `PHP_BINARY`, Vite HTTPS from `VITE_DEV_SERVER_KEY` / `VITE_DEV_SERVER_CERT` and run Reverb with `php artisan reverb:start`. Repos pick it up on their next pin bump and standards sync.

## [0.7.0] - 2026-11-16

### Upgrade notes

- **Every repo:** bump the three pins to `v0.7.0` and re-sync the standards. Only the AI rule changes (see below). Nothing else changes for an app without AI tools.
- **excubia-app:** already follows it (#320, PR #321); the re-sync only refreshes the AI line of the synced block.
- **externa-core:** follow it in externa-core#766 (flip the write defaults, split destructive actions, add collection and field tools).

### Changed

- **AI writes are on by default** (maintainer decision, 2026-11-16; `docs/ai-backend.md`, the AI line of `rules/backend.md`).
  - Reversible write tools now work out of the box: in the in-app assistant with approval, and over MCP for keys with `mcp:write`. `AI_TOOLS_WRITE_ENABLED` and `mcp.write_enabled` now default to `true` and turn writes off when wanted.
  - Destructive and security tools stay off by default (`AI_TOOLS_DESTRUCTIVE_ENABLED`) and are approved one call at a time. Security actions never reach MCP.
  - Upgrade notes:
    - Every repo: re-sync.
    - externa-core: flip the two defaults, and split destructive actions out of the write switch.
    - excubia-app: drop its "tools are read-only" repo rule and add the write tools.

## [0.6.1] - 2026-11-12

### Upgrade notes

- **Every app on v0.6.0:** bump the three pins to `v0.6.1`; the `ui-quality / ui-quality` check works again. Apps using `sidebar-entities`: re-pull `sidebar-entity-list`, or apply the class change to an overridden copy.

### Fixed

- `ui-quality.yml`: the contrast step failed in every app since v0.6.0 (`ENOENT … registry/src/components/ui/badge.tsx`), because the workflow checked out only `scripts/` from app-ui while `a11y-contrast.mjs` now reads the badge. It now passes the app's own badge (new input `badge-file`, default `resources/js/components/ui/badge.tsx`) and falls back to the registry's copy, which the sparse checkout now includes. Upgrade: bump the `uses:` pin; nothing else.
- `sidebar-entity-list`: the "Pinned" / "Needs attention" headings and the empty hint used `text-sidebar-foreground/70`, 3.15:1 on the light sidebar (below AA); they use the `text-sidebar-muted-foreground` token now. Upgrade: re-pull `sidebar-entity-list` (apps with an override: apply the same class change).

## [0.6.0] - 2026-11-12

### Upgrade notes

- **Every repo:** bump the three pins to `v0.6.0` (`qiick-standards.json` `ref`, the `@qiick` URL in `components.json`, every `uses: qiick-io/app-ui/.github/workflows/<workflow>.yml@…`) and re-sync the standards.
- **Every app:** after bumping the pins, `npx shadcn add @qiick/theme @qiick/badge --overwrite` (the theme changes for the dark status colours, #122, and the table scroll cue below). The `success`, `warning` and `info` badges keep their `/15` tint in dark mode too. Then make the axe smoke test assert that `color-contrast` ran (`docs/theme-tokens.md`, "Contrast check"), and pay the raw `neutral-*` entries in `ui-token-baseline.txt` (excubia-app: `nav-footer.tsx`, `text-sidebar-foreground hover:text-foreground`).
- **Every PHP repo:** re-sync. The automated-checks rule gains the PHP quality floor (PHPStan level 8 in apps, `max` in packages, the coverage ratchet) and `release.md` gains the required checks per repo. `scripts/qiick-ratchet.mjs` gains `phpstan --min-level` and a `coverage` mode; `phpstan` now also fails when `level:` is lower than on the base branch. Nothing fails until a repo calls `php-quality.yml` or passes `--min-level`.
- **excubia-app** (level 8, baseline 0 already):
  1. In `ci.yml`, add the job `php-quality: uses: qiick-io/app-ui/.github/workflows/php-quality.yml@v0.6.0` (defaults: level 8, build with `npm ci && npm run build`, floor in `coverage-floor.txt`), and drop the `PHPStan` and `Larastan baseline only shrinks` steps from the `tests` job.
  2. Commit `coverage-floor.txt`: the first run fails and prints the number, or locally with pcov / Xdebug `vendor/bin/pest --coverage-clover=build/qiick-coverage.xml && node scripts/qiick-ratchet.mjs coverage --clover build/qiick-coverage.xml --update`.
  3. Remove the local `migrations-frozen` job and `scripts/migrations-frozen.sh`, and rename the job `shared-migrations-frozen` to `migrations-frozen`, so the shared check is `migrations-frozen / migrations-frozen`.
  4. Ask the maintainer to make the required checks match `release.md`: add `php-quality / php-quality`, `pr-title / commitlint`, `app-ui-drift / drift`, `ui-quality / ui-quality` and `migrations-frozen / migrations-frozen`; drop `Migrations frozen`.
- **externa-core** (level 6, 51 baseline entries / 63 errors on `develop` on 2026-11-12): a ratchet, not a jump to 8.
  1. Add the job `php-quality` calling `php-quality.yml@v0.6.0` with `phpstan-min-level: ''` (the level may not drop and the baseline may not grow, but 6 passes), commit `coverage-floor.txt` as above, and drop the non-blocking `coverage` job of `tests.yml` (#288) and the PHPStan and ratchet steps of `quality`.
  2. One PR per level: raise `level:` to 7 and baseline its new errors (the ratchet allows it once, in that PR); pay the baseline down in later PRs; then the same for 8.
  3. At level 8, remove `phpstan-min-level: ''` so the default floor 8 applies.
  4. Ask the maintainer to make the required checks match `release.md`: add `php-quality / php-quality`, `pr-title / commitlint`, `app-ui-drift / standards`, `app-ui-drift / drift`; call `ui-quality.yml` and `migrations-frozen.yml`, rename the job `smoke` in `distribution.yml` to `distribution-smoke`, then require `ui-quality / ui-quality`, `migrations-frozen / migrations-frozen` and `distribution-smoke / smoke`.
- **excubia-core** (`max`, baseline 0, coverage gate already): optionally replace its own PHPStan, Pest coverage and `.github/assert-coverage.php` steps with `php-quality.yml` (`phpstan-min-level: max`, `coverage-thresholds: src/Checks=90 src=90`, `build-command: ''`); its lowest / stable matrix stays its own. Add the `pr-title.yml` caller, rename the job `standards` to `app-ui-drift`, and pin a release tag instead of `develop`.
- **Every app with tables (excubia-app#206, externa-core):** re-pull `npx shadcn add @qiick/theme @qiick/use-scroll-region @qiick/table @qiick/page-layout --overwrite` (`data-table` itself is unchanged; it gets the cue through `table` and `page-layout`). Merge the new `a11y.scrollableTable` key from `registry/locales/{en,de,it}.json` into the app's locale files. Nothing else: no props, wrappers or classes to add per page. Review `app-ui.overrides.json` entries for `table.tsx`, `page-layout.tsx` or `qiick-theme.css`, if any. An app whose axe test snapshots the DOM sees `role="region"` and `aria-label` on table scrollers that overflow.

### Added

- PHP quality floor (#63):
  - **Rule:** PHPStan level 8 at least in apps and `max` in packages; the level never drops and the baseline only shrinks. Apps fail CI below a committed line coverage floor (`coverage-floor.txt`, only rises); packages keep a fixed minimum per path (`standards/rules/checks.md`).
  - **Ratchet:** `qiick-ratchet.mjs phpstan --min-level <8|max>` and `qiick-ratchet.mjs coverage --clover <report>` (the floor file, `--update`, or `<path>=<percent>` minimums), from excubia-core's `assert-coverage.php`, with tests.
  - **Reusable workflow** `php-quality.yml`: PHPStan, the level floor and baseline ratchet, Pest with pcov coverage and the coverage ratchet, with the repo's synced script. Check name `php-quality / php-quality`. `scripts/new-product.mjs` adds it to `qiick.yml`.
  - **New products** start at level 8, baseline 0 and a coverage floor (`docs/new-product.md`).
  - **Required checks per repo** on `develop` and `main` in `standards/rules/release.md` (details).
- Scroll cue for wide tables on small screens (#118, for excubia-app#206): a table wider than its card fades out over the last 2rem on each side that hides columns, so phone users see that it scrolls.
    - Applies to every `Table` (its container) and every `TablePanel` (so every `DataTable`); a table that fits shows nothing, so desktop tables are unchanged.
    - `useScrollRegion` marks the hidden sides (`data-scroll-cue-left` / `-right`) on scroll, resize and content changes; the `theme` draws the fade as a mask, so it needs no colour and holds in light, dark and high contrast. The fade animates only without reduced motion and gives way to the focus ring on keyboard focus.
    - While it overflows, the scroller is a focusable region named "Scrollable table" (`a11y.scrollableTable`), so the keyboard can scroll it (WCAG 2.1.1, axe `scrollable-region-focusable`); standalone `Table`s in cards had no keyboard access before.
    - `useScrollRegion(accessibleName?)` takes an optional name and ignores containers whose own `overflow` is `visible`. Documented in `docs/list-page.md` ("Wide tables on small screens"); the playground `table` demo has a wide table in a phone-width card.

### Fixed

- `badge`: the `success` variant met only 4.42:1 in dark mode on the card and sidebar (green-400 on the `/20` tint), below WCAG AA (#77). The status variants drop `dark:bg-*/20` and use the `/15` tint in both modes: dark `success` 4.90:1, `warning` 5.47:1, `info` 6.10:1 on the card (5.62, 6.27 and 7.13:1 on the page). Light mode is unchanged.
- Status badges below AA on hover and on raised surfaces (#122). Dark `--success` and `--warning` move one step lighter (green-300, amber-300, like `--destructive` and `--info`), so the `/15` tint passes on popovers and muted rows (ink-800): dark `success` 3.87 → 5.02:1, `warning` 4.38 → 5.21:1 there. A link badge's hover now lowers the tint instead of raising it (`/25` → `/10`; dark `destructive` `/90` → `/50` under white text), so hovering only adds contrast: worst case `success` 4.32 → 5.49:1 light and 3.26 → 5.61:1 dark, `warning` 4.27 → 5.43 / 3.64 → 5.83, `info` 4.06 → 5.15 / 3.91 → 5.42, dark `destructive` 2.89 → 5.45:1. Light mode at rest is unchanged. `a11y-contrast.mjs` checks the hover state and the popover and muted surfaces too.
- `a11y-contrast.mjs` checks the status badges as they render: the variant's text on its tint, read from `badge.tsx` (or `--badge <file>`) and composited over the page, card and sidebar, in every mode and preset. The token pairs alone missed the dark tint.
- `docs/theme-tokens.md`: axe-core before 4.11.1 errors on `oklch(… none)` colours (Tailwind v4 `neutral-*`) and drops the whole `color-contrast` rule into `incomplete`; Pest's browser plugin bundles axe 4.10.3 and reads only `violations`. The page documents the assertion that keeps the rule visible.

## [0.5.0] - 2026-11-12

### Upgrade notes

- **Every app:** bump the three pins to `v0.5.0` (`qiick-standards.json` `ref`, the `@qiick` URL in `components.json`, every `uses: qiick-io/app-ui/.github/workflows/<workflow>.yml@…`) and re-sync the standards. The core pattern table renames the row "Notifications: toasts, bell and drawer", and the optional catalogue gains `table-cell-details`. Nothing else changes for an app that adopts neither.
- **Apps using `sidebar-entities` (excubia-app):** `npx shadcn add @qiick/sidebar-entity-list --overwrite`, which also pulls `@qiick/context-menu`. Pass `onTogglePin` to get the star action in the rows; pass `shouldShowPinHint={false}` to hide the empty-Pinned hint.
- **Adopting `table-cell-details`:** add it to `patterns` in `qiick-standards.json`, re-sync, then `npx shadcn add @qiick/table-cell-details`.
- **`notifications` (core):** excubia-app installs it with its in-app alerts (excubia-app#296). externa-core keeps its own copy until a follow-up moves it to the item. That move is a visible change, because the registry puts the bell in the sidebar header while Externa has it in the footer today: either move it, or list it as an override.

### Added

- Core pattern notification centre (#111): the `notifications` item, the persistent counterpart of toasts (`docs/notifications.md`, with the backend contract).
    - `NotificationsBell` sits in the sidebar header with the unread badge; `NotificationsDrawer` opens on the right with "Mark as read" per item and "Mark all as read". Clicking a notification marks it read and opens its link.
    - App-agnostic: the app maps its notification types to `{ icon, title, body, link, time }` and passes its routes to `createNotificationsSource()` (URLs or Wayfinder routes).
    - Works without realtime (the badge follows the shared prop on every visit) and live with an optional `subscribe` (Reverb). The sound is off by default, a user preference.
    - Upgrade: externa-core moves from its own copy to the item (follow-up there); re-sync the standards for the renamed row in the core pattern table.
- Optional pattern `table-cell-details` (#109): the `table-cell-details` item.
  - `TableCellDetails` keeps a table cell that holds a list on one line: a summary (a total, a count, or the first item and "+N"), then a ghost `icon-sm` button that opens the full detail in a popover at most 20rem wide, scrolling past about ten rows, and in a bottom drawer on mobile.
  - Two content variants per cell: `list` for names, `bar` for sizes or shares (bars on theme tokens, scaled against the largest value by `lib/table-cell-details.ts`, each with a visible value label).
  - The app passes the summary, title, accessible name ("Show 5 largest tables") and item labels translated; focus returns to the button on close.
  - Page: `docs/optional/table-cell-details.md`, linked from `list-page.md`. Listed in `standards/patterns.json`.
- `sidebar-entity-list` (#110): pin and unpin from the sidebar rows. `onTogglePin(entity)` on `SidebarEntityList` and `SidebarEntityFlyout` adds a star inside each row, aligned right (shown on hover and focus, always on touch screens), the same action in the row's right-click menu, and a star next to each record in the icon-only flyout. Pinned rows say "Unpin {name}", Needs attention rows "Pin {name}". After a toggle, focus follows the row into its new block. `shouldShowPinHint={false}` hides the empty-Pinned hint. Without `onTogglePin` nothing changes. The item now depends on `@qiick/context-menu`; no new locale keys.

## [0.4.0] - 2026-11-11

### Upgrade notes

- **Every repo with a `uiPreset` (excubia-app, externa-core):** re-sync. The UI block gains the two tiers of patterns: core, which every app follows, and optional, which an app adopts only through `"patterns"` in `qiick-standards.json`. It also gains the line "Optional patterns adopted in this repo". Without `patterns` nothing else changes, and no new check can fail.
- **Adopting optional patterns** is a choice per app, not part of the upgrade:
  1. add the names to `patterns` (`grouped-tabs` and `inbox-list` need a variant: `grouped-tabs:sub-menu` or `:two-rows`, `inbox-list:side-panel` or `:full-page`);
  2. re-sync;
  3. `npx shadcn add @qiick/<item>` for the items each page names.
  `command-palette`, `sidebar-entity-list` and `inbox-list` need the backend each page describes.
- **`theme`:** re-pull. The only change is the additive `[data-density='compact']` table rules, so nothing moves until an app sets the attribute.
- **`confirmation`:** re-pull it, and pass `isDestructive` for tool calls that delete. Apps that carry it as an `app-ui.overrides.json` entry (externa-core) drop the override.
- **`reasoning`:** re-pull it. It now opens while it streams. Drop any override for it.

### Added

- Optional patterns (#90): `docs/` splits into **core** patterns, which every app follows, and **optional** patterns in `docs/optional/`, which an app adopts only when they fit. `standards/patterns.json` is the catalogue. An app lists the ones it adopts in `qiick-standards.json` `"patterns"` (`"name"` or `"name:variant"`), and the sync names them in its agent files. An unknown name or a missing variant fails the sync and `--check`. The UI rule now says: ask to adopt an optional pattern instead of building a variant, and propose a new solution in app-ui instead of designing it inside one app. Upgrade: re-sync; add `patterns` only when adopting one.
- Optional pattern `keyboard-shortcuts` (#95): the `keyboard-shortcuts` item.
  - `ShortcutsProvider` runs one document listener for every shortcut a mounted component registers with `useShortcut`; the latest registration of a key wins.
  - Single-key shortcuts never fire while typing, and turn off with the user's setting (WCAG 2.1.4). ⌘ / Ctrl shortcuts never fire inside a rich-text editor, and a key another handler already took is left alone.
  - `?` opens the help dialog. `ShortcutHint` shows platform key caps.
  - `lib/shortcut-keys.ts` has the `mod+k` definitions and `RESERVED_SHORTCUTS` (⌘K palette, ⌘J Assistant, `?` help).
  - Page: `docs/keyboard-shortcuts.md`. New `shortcuts.*` locale keys.
- Optional pattern `command-palette` (#91): the `command-palette` item.
  - `CommandPalette` is a ⌘K / Ctrl+K dialog. It filters local `groups` (navigation, actions) as you type, and calls a debounced, abortable server `search` for records. It keeps recent results per browser, and ⌘ / Ctrl+Enter opens a link in a new tab.
  - `CommandPaletteTrigger` is the header control.
  - It builds on `keyboard-shortcuts`.
  - Page: `docs/command-palette.md`, including the backend rules: one throttled endpoint, scoped by policy. New `commandPalette.*` locale keys.
- Optional pattern `grouped-tabs` (#93): the `grouped-view-tabs` item. `GroupedViewTabs` groups a record's views by the question they answer, with open-item counts and a severity marker (icon and label) per view and per group. It comes in two variants, declared as `grouped-tabs:sub-menu` or `grouped-tabs:two-rows`. Below `sm` it is one select. Page: `docs/optional/grouped-tabs.md`, linked from the view rules in `page.md`. New `viewTabs.severity.*` locale keys.
- Optional pattern `sidebar-entities` (#92): the `sidebar-entity-list` item.
  - `SidebarEntityList` lists records under a nav item: Pinned first, in a stable order, then Needs attention, worst first and hidden when empty. "View all" ends it. Status shows as an icon with a label.
  - `SidebarEntityFlyout` opens the same blocks from the icon-only sidebar. `PinToggleButton` is the star that pins a record.
  - The optional sidebar filter: `SidebarFilterProvider`, `SidebarFilterInput`, `useSidebarFilter`.
  - Page: `docs/optional/sidebar-entities.md`, with the backend rules (pins table, deferred and cached shared prop, scoped by visibility), linked from `shell.md`. New `sidebarEntities.*` locale keys.
- Optional pattern `table-density` (#96): the `table-density-toggle` item (`TableDensityToggle`, `applyTableDensity`). The `theme` tightens table rows by 8px (a text row from 37px to 29px) under `[data-density='compact']`; controls keep their size. Page: `docs/optional/table-density.md`. New `tableDensity.*` locale keys. Upgrade: re-pull `theme` (additive rules only).
- Optional pattern `inbox-list` (#94): the `inbox-list` item.
  - `InboxSavedViews`: preset filter sets as URL links with counts, above the toolbar.
  - `InboxDetailSheet`: the item beside the list. Status, title, description and actions; then "What to do"; then collapsed sections; and "Open full page".
  - Variants: `inbox-list:side-panel` and `inbox-list:full-page`.
  - Page: `docs/optional/inbox-list.md` covers the fixed filter order, bulk actions authorized and logged per item, the item layout, empty views and one vocabulary per app. It is linked from `list-page.md`. New `inbox.*` locale keys.

### Changed

- `reasoning`: opens while the model thinks and closes when it finishes, as shadcn's AI Elements Reasoning does; once the person opens or closes it, their choice wins (#85). It used to stay collapsed. Upgrade: re-pull `reasoning`.

### Fixed

- `confirmation`: Approve takes the brand (default) variant for a call that writes and the destructive variant only with the new `isDestructive` prop, so approving a create no longer looks like a delete (#83). Upgrade: re-pull `confirmation` and pass `isDestructive` for calls that delete.

## [0.3.0] - 2026-11-10

### Upgrade notes

- **Vite+ apps (excubia-app):** set `"oxlint": true` in `qiick-standards.json`; the sync then manages `.oxlintrc.standards.json` and `.oxlintrc.i18n.json` (identical to excubia-app's, so nothing changes there). **externa-core** keeps `"eslint": true` until it moves to Vite+ in 1.5.0 (#609).

- **Every repo:** re-sync. The `AGENTS.md` / Copilot block shrinks (37.5 KB to 20.1 KB in an app with PHP, UI and distribution rules) and the sync writes the full rule pages to `.qiick/standards/`; commit that directory. If the repo's Prettier formats Markdown, add `.qiick/` to `.prettierignore` so a format run never changes the managed files.

### Changed

- Standards aligned with the decisions of 2026-11-09 / 10 (#61): **Vite+ is the frontend toolchain** and excubia-app the reference that sets the lint rules (`stack.md`, core and details; `checks.md`; the new-product guide and `scripts/new-product.mjs` keep the kit's Vite+ and write `oxlint: true`); the pack ships excubia-app's Oxlint configs (`"oxlint": true`). `stack.md` gains the local-environment rules (one database per app, re-seed instead of copies, clean up worktrees / Herd sites / databases after a task). `git.md`: issue and PR metadata at creation, branch protection and update-branch, merge commits only on `main`, merge-back through a PR, nothing personal in tracked files. `release.md`: the release PR and the merge-back take merge commits.
- Standards: progressive disclosure. Each rule page keeps its always-needed **core** in the agent files and moves the rest (casing and role-suffix table, stack versions and toolchain, backend API / security / logging / realtime / AI / operations, the automated checks list, release lifecycle, distribution steps, the UI pattern table) to `.qiick/standards/<page>.md`, with a pointer that says when to read it. Idea from mattpocock/skills `writing-for-agents` (context load, disclosure by branch).
- `rules/code.md`: new rule "Current sources, not memory": read the current official page before writing framework code or copying an upstream registry component, name the source page in the copied file, and record upstream items in the registry README (the AI Elements copies had silently gone stale). Upgrade: re-sync.
- Docs and comments say "the maintainer" (or "product decision") instead of a name: `RELEASING.md`, `docs/README.md`, the registry README and the `reasoning` item (#76). Upgrade: re-pull `reasoning` (comment only).
- app-ui's own CI reruns on an edited pull request, so a fixed title turns `pr-title` green without reopening the PR (#79).

## [0.2.1] - 2026-11-09

### Upgrade notes

- Released as a patch at Luca's call so externa-core 1.4.0 can take it; by the semver table it would be a minor (the AI Elements compound exports are removed). Only externa-core uses those items.
- **Apps with the Assistant (externa-core):** re-pull `trace`, `tool`, `reasoning`, `chain-of-thought`, `sources`, `suggestion`, `confirmation` and `ai-answer-parts` (`npx shadcn add @qiick/<name> --overwrite`), merge the locale keys (`ai.tool.*` is new, `ai.approval.*` moves into the registry), delete `components/ai-elements/use-open-state.ts`, and pass `describeToolCall` to `AiAnswerParts` with a sentence for each of your tools and actions. The compound exports (`ToolHeader`, `ToolContent`, `ToolInput`, `ToolOutput`, `ReasoningTrigger`, `ReasoningContent`, `SourcesTrigger`, `SourcesContent`, `Source`, `ChainOfThoughtHeader`, `ChainOfThoughtContent`, `ChainOfThoughtStep`) are gone.

### Added

- `date-range-picker` from externa-core (#62): one field, a two-click range on `Calendar` with a hover preview and Clear; optional `withTime` (start and end `Input type="time"`, Apply, `YYYY-MM-DDTHH:mm` in local time) and `min` / `max`. New keys `dateRangePicker.startTime`, `endTime`, `apply`. Upgrade: optional, `npx shadcn add @qiick/date-range-picker` (Excubia's custom time range, qiick-io/excubia-app#247).

### Changed

- AI Elements rebuilt on shadcn **Trace**, as shadcn did upstream (ui.shadcn.com/docs/ai-elements/base): a tool call is one line with a sentence the app writes (`AiAnswerParts` `describeToolCall`), never the JSON of its arguments and result; reasoning, chain of thought and sources are Trace lines too. New items `trace`, `suggestion` (a plain scrolling row: the ScrollArea version clipped the chips inside the answer's flex column) and `confirmation` (on `Item`). `docs/chat-and-assistant.md` describes the new answer anatomy.

## [0.2.0] - 2026-11-09

### Upgrade notes

- **Every app:** bump the three pins from `v0.1.0` to `v0.2.0` (`qiick-standards.json` `ref`, the `@qiick` URL in `components.json`, every `uses: qiick-io/app-ui/.github/workflows/<workflow>.yml@…`), then re-sync the standards pack and re-pull changed registry items (`file-card`, `chat-layout`, `alert`, `calendar`).
- New ratcheted lint rules and the thin-controller arch test ship with baselines, so existing apps stay green; new apps start at zero.

### Added

- Prose rules as ratcheted checks. `qiick-standards.eslint.js` exports `qiickRatchetedRules()`: `no-restricted-imports` (other icon / component / toast libraries, `sonner` outside `@/lib/toast`), `no-restricted-properties` (`navigator.clipboard` outside `@/lib/clipboard`), `@typescript-eslint/naming-convention` (boolean prefixes, type-aware) and `id-length`; off in a plain lint run, on with `QIICK_RATCHET=1`, ratcheted per file and rule (`qiick-ratchet.mjs lint` now takes several comma-separated rules). The architecture test gains "controllers stay thin" (at most five public methods, existing debt in `controllerPublicMethods`). Measured on externa-core `develop`: 512 naming and 130 id-length findings, 14 controllers to baseline; app-ui baselines 29 + 2. Upgrade (ESLint repos): add `...qiickRatchetedRules([...])`, a `lint:standards` script and CI step, run it once with `--update`; PHP repos: paste the controller entries the test prints into `naming-architecture.php`.
- New-product path: `docs/new-product.md` (empty repo to first green CI, required checks to ask for, a proposed `qiick-io/app-template`), `scripts/new-product.mjs` (writes `qiick-standards.json`, the `@qiick` registry in `components.json` and `.github/workflows/qiick.yml`, all pinned to one app-ui ref, then runs the sync) and `standards/rules/stack.md` (Laravel 13 React starter kit, Inertia 3, Pest 5, Node 24, ESLint + Prettier as the one lint toolchain, SQLite, Horizon, Reverb, en / it / de, Herd), synced into repos with `"app": true`. Every managed `AGENTS.md` block now links the guide. Affects every repo: re-sync; apps also get the Stack section. `docs/app-agents-section.md` is deleted.
- Pattern pages, each naming the externa-core (or excubia-app) files it follows: `forms.md` (page vs drawer vs dialog, `Field` / `FieldError`, `useForm` vs `<Form>`), `detail-page.md`, `auth.md` (Fortify, 2FA, passkeys, SSO through Signaculum with `qiick/laravel-oidc`), `roles-and-permissions.md` (`PermissionEnum`, `<app>:sync-permissions`, `permission:` middleware, policies, `useCan`), `error-pages.md`, `realtime.md`, `api.md`, `security-headers.md`, `logging-and-audit.md`, `ai-backend.md`. `standards/rules/backend.md` summarises them and is synced into PHP repos; `rules/ui.md` lists the four UI pages. Upgrade: re-sync.
- Reusable workflows so no app keeps its own copy: `pr-title.yml` (commitlint on the PR title, no dependency in the app; `rules/git.md` claimed it, now apps can run it), `ui-quality.yml` (theme-token ratchet, WCAG contrast of the installed `@qiick/theme` with app-ui's `a11y-contrast.mjs --theme-dir`, optional axe smoke browser test) and `migrations-frozen.yml` (excubia-app's forward-only migration check, freeze baseline now optional). The pack syncs `scripts/check-ui-tokens.mjs` (identical to the externa-core and excubia-app copies) and a `scripts/ui-token-baseline.txt` template into Laravel apps with a `uiPreset`. Upgrade: apps call the three workflows and may delete their own `a11y-contrast.mjs` and `migrations-frozen.sh`.
- `alert` (status variants `success` / `warning` / `info`) and `calendar` (connected range band, module-level slots for a hover preview) from externa-core's `ui/`, so its drift check covers them. `calendar` adds the `react-day-picker` dependency.

### Changed

- `files-grid`: `FileCard` follows externa-core #592 / #596. The whole card is square; the preview fills the area above a 40px name row (`cover`: edge to edge, no blurred strip); the name row has the name, a ghost `icon-xs` tag button with the tags in a `HoverCard` (only when there are tags) and a ⋮ `DropdownMenu` with the same actions as the right-click menu; folders look like files; no tab stop on the card surface. `FileGrid`: 2 columns on phones, `minmax(15rem, 1fr)` from `sm`. New locale keys `files.card.moreActions`, `files.card.tagsMenu_one` / `_other`; `files.tags.moreTags` removed. Upgrade: `npx shadcn add @qiick/files-grid --overwrite` (+ `badge`, `dropdown-menu`, `hover-card`) and merge the locale keys.
- Docs: `shell.md` (offline presence and the disabled realtime dot are solid `bg-muted-foreground`), `theme.md` (registry presets set 8 brand tokens, never the `ai` tokens), `theme-tokens.md` (radius example), `files-grid.md` (the square card). `rules/release.md` gains the release lifecycle (beta / rc, Keep a Changelog with Upgrade notes, required check names) and `rules/distribution.md` the GHCR tags, docs site, Packagist checklist and the excubia-app install-smoke exception.
- `chat-layout`: `ChatLayout` takes `isThreadOpen` for the phone layout (list or thread, full width, below `md`), `data-*` attributes for its parts (`listColumnProps`, `listProps`, `threadProps`), passes other props to its root, and marks its parts with `data-slot`. Without `isThreadOpen` it renders as before. externa-core's `/ai` and `/chat` now render through it.

## [0.1.0] - 2026-11-09

First tagged release. Everything below was on `develop` only; apps pinned `develop`.

### Upgrade notes

- **Every app:** replace `develop` with `v0.1.0` in the three pins: `"ref"` in `qiick-standards.json`, the `@qiick` URL in `components.json`, and every `uses: qiick-io/app-ui/.github/workflows/<workflow>.yml@develop`. Nothing else changes: the content is the `develop` the apps already synced.
- Optionally extend `github>qiick-io/app-ui//renovate/app-ui` in `renovate.json` so later releases arrive as PRs (see `RELEASING.md`).

### Added

- Versioning: `RELEASING.md` describes the tag that pins the registry, the standards pack and the reusable workflows together, the three places an app pins it, pre-release naming and the release commands; `renovate/app-ui.json` is a Renovate preset that bumps the three pins in one PR.
- `standards/`: the qiick standards pack, one public source of the code, testing, git, release and UI rules for every qiick repo. `scripts/sync-standards.mjs` writes it into a repo (`AGENTS.md` / `CLAUDE.md` / `.github/copilot-instructions.md` blocks, `.cursor/rules/`, `tests/Arch/NamingArchitectureTest.php`, a zero-dependency ESLint kebab-case file-name config); `drift-check.yml` gains `standards: true` (and `registry: false` for repos without the UI registry) to fail CI on a drifted copy. Affects every app: add `qiick-standards.json`, run the sync, fill `tests/Arch/naming-architecture.php`. `docs/app-agents-section.md` is superseded by the pack.
- Automated checks in the pack: knip, `noUnusedLocals` / `noUnusedParameters`, strict Eloquent models, a Larastan baseline ratchet and a hard-coded JSX text ratchet (`scripts/qiick-ratchet.mjs`), plus the self-hosted app distribution contract and the reusable `app-distribution-smoke.yml` (create-project, non-interactive install, health, upgrade from the previous tag). This repo runs knip and the i18n ratchet (registry sources: 0 literals) in CI; `knip` and `eslint-plugin-i18next` are new dev dependencies.

### Changed

- `table`, `alert-dialog`, `switch`, `toggle-group`, `badge`, `sheet` and `tooltip` re-pulled from shadcn new-york-v4: table without `forwardRef` and with a `data-slot` on every part (header cells in normal case, foreground colour, cells `whitespace-nowrap`); alert dialog with `size` (`default` / `sm`), `AlertDialogMedia`, and `AlertDialogAction` / `AlertDialogCancel` taking Button `variant` and `size` (Action defaults to `default`: pass `variant="destructive"` for deletes); switch with `size` (`default` / `sm`); toggle group with `spacing` (items keep the qiick toggle sizes); badge with `ghost` and `link` (the qiick status variants stay); sheet with `showCloseButton`; tooltip in the upstream look (`bg-foreground` / `text-background`, was `bg-primary`). Apps must check `AlertDialogAction` call sites.
- Every `ui/` item imports Radix from the single `radix-ui` package; the `@radix-ui/react-*` dependencies are gone from the items. Installing the items lets an app remove its `@radix-ui/*` packages.
- `drawer` documents its qiick additions (`DrawerNested`, `showOverlay`, focus on open, right-side width).
- Page views are line tabs under the header, each with its own URL, never a segmented control in `headerActions`: the header keeps only actions. A segmented control filters one view, in the filter row. A list row opens its record and editing becomes a row action (`docs/page.md`, `docs/dashboard.md`). Apps that switch views with a `ToggleGroup` in the header (externa-core Overview / Health) must move to tabs. `docs/page.md` gives the test (does the choice change the content, or only the rows?) and a table of the existing cases.
- `card` follows the shadcn new-york v4 card: `CardAction` and a grid header (#15).
- The theme ships as registry items, not an npm package: `@qiick/theme` (`resources/css/qiick-theme.css`) and `@qiick/theme-blue` (`resources/css/qiick-theme-blue.css`). One version covers tokens and components, and the drift check covers the theme. `packages/app-theme` is removed; the token reference is `docs/theme-tokens.md`.

### Added

- Chat patterns from externa-core: `ai-answer-parts` (an AI answer's reasoning, tool calls, chain of thought, text, sources and token usage) on the AI Elements items `shimmer`, `reasoning`, `chain-of-thought`, `tool`, `sources`, `context`, `code-block` and the `ai-message-parts` lib; human chat `chat-message-reactions`, `chat-attachment-file`, `chat-reply-quote`, `chat-pinned-bar`, `chat-mention`; `clipboard` lib; `collapsible` and `progress`. Adds `shiki`. Locale keys `ai.reasoning.*`, `ai.tool.*`, `ai.sources.*`, `ai.usage.*`, `chat.*`. `docs/chat-and-assistant.md` describes AI answers and human chat messages.
- Wave 2 patterns from externa-core: `data-table` (server-driven TanStack `DataTable`, `DataTableColumnHeader`, `DataTableFacetedFilter`, select / expand columns; adds `@tanstack/react-table`), `paginated-multi-select` (server-searched Popover + Command picker, single-select with `multiple={false}`), `removable-badge` (tag chip with a labelled remove button), `user-hover-card` (user card on hover, presence as a prop) and `spinner`. Locale keys `common.noResults`, `common.sortAscending`, `common.sortDescending`, `common.clearFilters`, `a11y.search`, `a11y.loading`, `picker.*`. The playground `#/users` screen is on `DataTable` with `ButtonGroup` row actions; `docs/list-page.md` describes both.
- `input-otp` and `slider` items (shadcn new-york-v4), with playground demos.
- `tabs` item: the shadcn new-york v4 tabs with the `line` variant, for page views (`docs/page.md`). Taken from Excubia, which tried it first.
- `stat-card` item (`StatCard`, `trendOf`): key numbers from the shadcn `dashboard-01` block (section cards), documented in `docs/dashboard.md` (#15).
- Registry items `card`, `context-menu`, `avatar`, `drawer`, `actions-overflow`, `user-avatar` (with `ConnectionDot`), `nav-user` (sidebar user menu), `files-grid` and `assistant-panel`, extracted from externa-core and made generic (props and slots instead of Inertia routes, Wayfinder and Externa types); docs point to them instead of externa-core files. Apps that already have `ui/card.tsx`, `ui/avatar.tsx`, `nav-user.tsx`, `user-info.tsx` or `user-menu-content.tsx` from the starter kit must install the items (`npx shadcn add @qiick/<name> --overwrite`) and adapt the call sites, or list the files in `app-ui.overrides.json`.
- Theme tokens `--avatar-1` … `--avatar-10` and `--avatar-foreground` (per-user avatar swatches), checked by `a11y:contrast`.
- Playground `#/files` screen.
- `AGENTS.md` (+ `CLAUDE.md`) with the UI rules for every qiick app, `docs/` with one page per pattern (shell, page, list page, settings, empty states, destructive actions, dashboard, chat and Assistant, files grid, theme), the UI section template for app repos, and `RELEASING.md`; README header.
- Drift check (#5): `scripts/check-drift.mjs` compares an app's installed registry files with the tag pinned in its `components.json`, with `app-ui.overrides.json` for intentional changes (reason required, stale entries fail), and prints a diff; reusable workflow `.github/workflows/drift-check.yml`; tests run in CI.
- Registry items extracted from externa-core 1.4.0 (#3): `ui` button, input, input-group, native-select, select, toggle, toggle-group, dropdown-menu, dialog, alert-dialog, sheet, field, badge, table, pagination, empty, switch, checkbox, radio-group, tooltip, sidebar (straight active bar), label, separator, skeleton, textarea, breadcrumb, message, bubble; `use-mobile`; components header-icon-button, page-header, page-layout, data-table-toolbar, page-empty-state, settings-form-actions, confirm-destructive-dialog, app-shell.
- `chat-layout`: list column, thread and composer of the externa-core `/ai` and `/chat` pages (#3).
- `registry/locales/{en,it,de}.json`: the translation keys the items use (#3).
- `check-ui-tokens` in `npm run lint`: no raw palette, `#hex` or arbitrary font sizes in the registry (#3).
- Playground: a demo per item and full screens (`#/users`, `#/settings`, `#/assistant`, `#/chat`, `/dark`) for side-by-side checks against externa-core (#3).
- `@qiick/app-theme` tokens extracted from externa-core 1.4.0: palette scales, light/dark/high-contrast colour tokens in the `base` cascade layer, `--brand-primary` accent (teal default), `--primary-hover`, sidebar and AI tokens, focus-ring rule, control-size scale (24/32/40 px), base and reduced-motion rules; documented in `packages/app-theme/README.md` (#2).
- `presets/blue.css` brand preset (Excubia), the shared base + brand-only model from externa-core `config/theme-presets.php` (#2).
- `npm run a11y:contrast`: WCAG 2.2 AA check of every token pair in light, dark and both high-contrast modes, for teal and every preset, including `--primary-hover`; runs in CI (#2).
- Playground shows the theme tokens with a preset and high-contrast switch (#2).
- npm workspaces for `@qiick/app-theme` and the shadcn registry, built with `shadcn build` into the committed `public/r` (#1).
- Vite playground that renders every registry item in light and dark mode (#1).
- CI: lint, Prettier, typecheck, build, stale `public/r` check and Conventional Commits; Dependabot (#1).
- `utils` registry item: `cn()` aware of the control-size spacing keys (#1).

### Fixed

- Accessibility (WCAG 2.2 AA axe sweep on externa-core):
    - `sidebar`: group labels use the new solid `--sidebar-muted-foreground` token (theme item: ink-500 / ink-400, ink-700 / ink-200 in high contrast; 4.6:1 or more) instead of `text-sidebar-foreground/70`, which failed contrast in light mode.
    - `data-table`: the select column's checkboxes have a 24px hit area with the same 16px look (`checkboxTargetClassName`, exported for hand-built tables).
    - `page-layout`: the `TablePanel` scroller joins the tab order while its content overflows (new `use-scroll-region` hook item), so the keyboard can scroll it. The hook sets `tabindex` on the node itself (React state lost it after a re-render), re-measures on any content change, and works without `ResizeObserver` (jsdom unit tests).
    - `page-header` / `data-table-toolbar`: below `sm` the filter row wraps, search full width on its own row, then the other controls; on a phone they drew on top of each other.
- `data-table` pins `@tanstack/react-table@^8.21.3`: unpinned, `shadcn add` installed v9, which drops `useReactTable` / `getCoreRowModel`. Sortable column headers (`DataTableColumnHeader`) are normal case, foreground and `text-sm` like the plain ones, as in shadcn's data table (they were muted, uppercase and `text-xs`). `data-table` cells have an `h-10` minimum, so every row is 41px like externa-core's admin tables.
- `paginated-multi-select`: the trigger (`role="combobox"`) gets an accessible name, the new `aria-label` prop or else the placeholder. A combobox takes no name from its content; axe reported it as critical (`button-name`), found by Excubia's smoke test.
- `input-group` has a transparent background in dark mode, like `input`. It had shadcn's `dark:bg-input/30`, so a search field or a password field looked lighter than the plain inputs next to it.
- `docs/page.md`: link tabs set `aria-controls={undefined}` on each `TabsTrigger`. Without it, axe reports a critical `aria-valid-attr-value` (found by externa-core's axe smoke test).
- Drift check: an override can now explain a **missing** file of an installed item, not only a changed one. The source app (externa-core) keeps `lib/list-per-page.ts` and `layout/chat-layout.tsx` elsewhere.

[Unreleased]: https://github.com/qiick-io/app-ui/compare/v0.15.0...HEAD
[0.15.0]: https://github.com/qiick-io/app-ui/compare/v0.14.0...v0.15.0
[0.14.0]: https://github.com/qiick-io/app-ui/compare/v0.13.0...v0.14.0
[0.13.0]: https://github.com/qiick-io/app-ui/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/qiick-io/app-ui/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/qiick-io/app-ui/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/qiick-io/app-ui/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/qiick-io/app-ui/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/qiick-io/app-ui/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/qiick-io/app-ui/compare/v0.6.1...v0.7.0
[0.6.1]: https://github.com/qiick-io/app-ui/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/qiick-io/app-ui/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/qiick-io/app-ui/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/qiick-io/app-ui/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/qiick-io/app-ui/compare/v0.2.1...v0.3.0
[0.2.1]: https://github.com/qiick-io/app-ui/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/qiick-io/app-ui/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/qiick-io/app-ui/releases/tag/v0.1.0
