# Fleet product dependencies

Same stack majors, same caret ranges, same first lock targets across the
Laravel products. The machine-readable source is
[`standards/dependency-baseline.json`](../standards/dependency-baseline.json);
the pinned standards check runs it offline in **REPORT** (warn-only) mode and
never fails the gate on drift alone. Package Composer libraries keep the
[package compatibility matrix](package-matrix.md); this page is the **product**
inventory.

**Products compared (read-only on `develop`):** `excubia-app`, `instituta-core`,
`signaculum-core`, `externa-core`. Snapshot taken 2026-12-15 via GitHub Contents
API. Product repos are not changed by the PR that publishes this page;
alignment lands in each product's own PRs.

**Reference app:** `excubia-app` sets the shared React / Vite+ line. An app that
differs converges on it ([stack](../standards/rules/stack.md)).

## How to read the tables

| Column | Meaning                                                                                                                                            |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fleet  | Canonical `composer.json` / `package.json` range from the app profile                                                                              |
| Status | `aligned`, `capability` (only products that need the feature declare it), `diverge` (range differs), `absent` (missing where the fleet expects it) |
| Action | `keep` (reviewed exception in the baseline JSON) or `align` (proposed product PR; target and risk below)                                           |

Capability rows do not require every product to declare the package. When a
product declares one, its range must match the fleet constraint (or carry a
dated exception).

## Core stack (required in every product)

| Dependency                          | Fleet                                       | excubia-app | instituta-core | signaculum-core | externa-core | Status  | Action                                       |
| ----------------------------------- | ------------------------------------------- | ----------- | -------------- | --------------- | ------------ | ------- | -------------------------------------------- |
| `php`                               | `^8.4` (externa `^8.4.28`)                  | `^8.4`      | `^8.4`         | `^8.4`          | `^8.4.28`    | aligned | —                                            |
| `laravel/framework`                 | `^13.44.1`                                  | same        | same           | same            | same         | aligned | —                                            |
| `laravel/fortify`                   | `^1.44`                                     | same        | same           | same            | same         | aligned | —                                            |
| `inertiajs/inertia-laravel`         | `^3.0`                                      | same        | same           | same            | same         | aligned | —                                            |
| `laravel/wayfinder`                 | `^0.1.14`                                   | same        | same           | same            | same         | aligned | —                                            |
| `laravel/tinker`                    | `^3.0`                                      | same        | same           | same            | same         | aligned | —                                            |
| `spatie/laravel-permission`         | `^8.5`                                      | `^8.5`      | `^8.5`         | `^8.5`          | `^8.0`       | diverge | **align** A1                                 |
| `spatie/laravel-activitylog`        | `^5.1.3`                                    | `^5.1.3`    | `^5.1.3`       | `^5.1.3`        | `^5.0`       | diverge | **align** A2                                 |
| Node (`.nvmrc` / `engines`)         | `26` / `26.x`                               | 26          | 26             | 26              | 24 / `24.x`  | diverge | **keep** (Externa release lane → 2027-01-31) |
| `react` / `react-dom`               | `^19.3.1`                                   | same        | same           | same            | same         | aligned | —                                            |
| `@inertiajs/react`                  | `^3.11.0`                                   | same        | same           | same            | same         | aligned | —                                            |
| `typescript`                        | `^7.0.2`                                    | same        | same           | same            | same         | aligned | —                                            |
| `vite-plus`                         | `1.8.0`                                     | `1.8.0`     | `1.8.0`        | `1.8.0`         | `1.5.1`      | diverge | **keep** (Externa release lane)              |
| `vite` (Vite+ alias)                | `npm:@voidzero-dev/vite-plus-core@8.3.8001` | same        | same           | same            | `@…@1.5.1`   | diverge | **keep** (Externa release lane)              |
| `tailwindcss` / `@tailwindcss/vite` | `^4.3.5`                                    | `^4.3.5`    | `^4.3.5`       | `^4.3.5`        | `^4.3.4`     | diverge | **align** A3                                 |
| `lucide-react`                      | `^1.83.0`                                   | `^1.83.0`   | `^1.83.0`      | `^1.83.0`       | `^1.69.0`    | diverge | **align** A4                                 |
| `i18next`                           | `^27.2.2`                                   | `^27.2.2`   | `^27.2.2`      | `^27.2.2`       | `^26.7.1`    | diverge | **keep** (Externa release lane)              |
| `react-i18next`                     | `^18.0.3`                                   | `^18.0.3`   | `^18.0.3`      | `^18.0.3`       | `^17.1.12`   | diverge | **keep** (Externa release lane)              |
| `laravel-vite-plugin`               | `^3.2.1`                                    | same        | same           | same            | same         | aligned | —                                            |
| `@vitejs/plugin-react`              | `^6.3.0`                                    | `^6.3.0`    | `^6.3.0`       | `^6.3.0`        | `^6.2.1`     | diverge | **align** A5                                 |
| `@types/react`                      | `^19.3.3`                                   | `^19.3.3`   | `^19.3.3`      | `^19.3.3`       | `^19.3.0`    | diverge | **align** A6                                 |
| `@tanstack/react-table`             | `^8.21.3`                                   | same        | same           | same            | same         | aligned | —                                            |

## Capability packages (declare only when the product needs them)

| Dependency                                           | Fleet                 | Who has it                                                    | Notes                                  | Action                            |
| ---------------------------------------------------- | --------------------- | ------------------------------------------------------------- | -------------------------------------- | --------------------------------- |
| `laravel/ai`                                         | `^1.4.2`              | excubia, instituta, externa                                   | signaculum has no AI surface           | —                                 |
| `laravel/mcp`                                        | `^1.3`                | excubia, instituta, externa                                   | signaculum has no MCP server yet       | —                                 |
| `laravel/passport`                                   | `^13.12`              | excubia (`13.x-dev#7275682…`), signaculum, externa (`^13.12`) | OAuth / OIDC server products           | **align** A7 (excubia)            |
| `laravel/horizon`                                    | `^5.51`               | instituta `^5.51`, externa `^5.48`                            | Redis queues                           | **align** A8 (externa)            |
| `laravel/reverb`                                     | `^1.14`               | instituta, externa                                            | Realtime                               | aligned where present             |
| `laravel/chisel`                                     | `^0.1.0`              | excubia, instituta, signaculum                                | externa still on its own frontend lane | **keep** until Externa Vite+ lane |
| `nuwave/lighthouse`                                  | `^6.69`               | externa only                                                  | GraphQL API                            | **keep** (product-specific)       |
| `laravel/pulse`                                      | `^1.7`                | externa only                                                  | Operator metrics                       | **keep** (product-specific)       |
| `league/flysystem-aws-s3-v3`                         | `^3.25`               | instituta, externa                                            | Object storage                         | aligned where present             |
| `smalot/pdfparser`                                   | `^2.13`               | instituta `^2.13`, externa `^2.12`                            | PDF ingest                             | **align** A9 (externa)            |
| `react-day-picker`                                   | `^10.0.2`             | three on `^10.0.2`, signaculum `^9.14.0`                      | Calendar                               | **align** A10 (signaculum)        |
| `@inertiajs/vite` / `@laravel/vite-plugin-wayfinder` | `^3.11.0` / `^0.1.11` | three products; externa absent                                | Follows Vite+ / Wayfinder adoption     | **keep** (Externa release lane)   |

## qiick Composer packages

| Dependency                       | Fleet intent                         | excubia                       | instituta | signaculum | externa                | Action                                                                 |
| -------------------------------- | ------------------------------------ | ----------------------------- | --------- | ---------- | ---------------------- | ---------------------------------------------------------------------- |
| `qiick/laravel-access`           | reviewed tag or shared `^1.0@RC`     | `^1.0@RC`                     | `^1.0@RC` | `^1.0@RC`  | `dev-develop#5ce3170…` | **align** A11 (externa → `^1.0@RC`)                                    |
| `qiick/laravel-oidc`             | reviewed tagged release              | `^1.0@RC`                     | —         | `^1.0@RC`  | `^1.0@beta`            | **align** A12 (externa → `@RC`); instituta adopts when OIDC lands      |
| `qiick/excubia-core`             | F26 required                         | `dev-develop#… as 1.0.0-rc.2` | —         | —          | —                      | **keep** (dated F26 adoptions in baseline)                             |
| `qiick/laravel-ai-conversations` | shared beta pin when AI memory is on | same pin                      | same pin  | —          | —                      | **keep** until a tagged beta; then one constraint                      |
| `qiick/laravel-api-keys`         | `^1.0@RC`                            | yes                           | yes       | yes        | —                      | **keep** until Externa adopts the shared form                          |
| `qiick/laravel-http-basics`      | `^1.0@RC`                            | yes                           | yes       | yes        | —                      | same                                                                   |
| `qiick/laravel-mcp-oauth`        | `^1.0@RC`                            | yes                           | yes       | yes        | —                      | same                                                                   |
| `qiick/laravel-outbound`         | `^1.0@RC`                            | yes                           | yes       | yes        | —                      | same                                                                   |
| `qiick/laravel-settings`         | `^1.0@RC`                            | yes                           | yes       | yes        | —                      | same                                                                   |
| `qiick/laravel-audit`            | `^1.0@RC`                            | yes                           | —         | yes        | —                      | **keep** (capability); instituta/externa adopt when the audit UI lands |

## Dev tooling (required floor)

| Dependency                    | Fleet                    | Notable drift                   | Action                                        |
| ----------------------------- | ------------------------ | ------------------------------- | --------------------------------------------- |
| `larastan/larastan`           | `^3.9` (externa `^3.12`) | externa already above the floor | —                                             |
| `laravel/pint`                | `^1.27`                  | aligned                         | —                                             |
| `pestphp/pest`                | `^5.3`                   | externa `^5.0`                  | **align** A13                                 |
| `pestphp/pest-plugin-browser` | `^5.2`                   | externa `^5.0`                  | **align** A14                                 |
| `pestphp/pest-plugin-drift`   | `^5.0`                   | externa absent                  | **align** A15 (with Vite+ / Oxlint lane)      |
| `laravel/pao`                 | `^1.0.6`                 | externa absent                  | **align** A16 when agent test output is wired |

## Proposed alignments (product PRs; not this repo)

Do these in the named product. Risk is for a caret bump inside the same major
unless noted.

| ID  | Product         | Change                                                                                        | Risk                                                                            |
| --- | --------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| A1  | externa-core    | `spatie/laravel-permission` `^8.0` → `^8.5`                                                   | Low: minor floor; run permission and role tests                                 |
| A2  | externa-core    | `spatie/laravel-activitylog` `^5.0` → `^5.1.3`                                                | Low: activity log feature tests                                                 |
| A3  | externa-core    | `tailwindcss` and `@tailwindcss/vite` `^4.3.4` → `^4.3.5`                                     | Low: visual smoke light/dark                                                    |
| A4  | externa-core    | `lucide-react` `^1.69.0` → `^1.83.0`                                                          | Low: icon import names                                                          |
| A5  | externa-core    | `@vitejs/plugin-react` `^6.2.1` → `^6.3.0`                                                    | Low: build                                                                      |
| A6  | externa-core    | `@types/react` `^19.3.0` → `^19.3.3`                                                          | Low: `tsc`                                                                      |
| A7  | excubia-app     | `laravel/passport` from `13.x-dev#7275682…` → `^13.12` once the needed fix is on a stable tag | Medium: OAuth/OIDC suite; keep the commit pin only while the fix is unpublished |
| A8  | externa-core    | `laravel/horizon` `^5.48` → `^5.51`                                                           | Low: queue smoke                                                                |
| A9  | externa-core    | `smalot/pdfparser` `^2.12` → `^2.13`                                                          | Low: PDF ingest fixtures                                                        |
| A10 | signaculum-core | `react-day-picker` `^9.14.0` → `^10.0.2`                                                      | Medium: calendar regression (baseline already warns)                            |
| A11 | externa-core    | `qiick/laravel-access` commit pin → `^1.0@RC`                                                 | Medium: access / roles matrix                                                   |
| A12 | externa-core    | `qiick/laravel-oidc` `^1.0@beta` → `^1.0@RC`                                                  | Medium: OIDC login and token tests                                              |
| A13 | externa-core    | `pestphp/pest` `^5.0` → `^5.3`                                                                | Low: full Pest run                                                              |
| A14 | externa-core    | `pestphp/pest-plugin-browser` `^5.0` → `^5.2`                                                 | Low: browser suite                                                              |
| A15 | externa-core    | add `pestphp/pest-plugin-drift` `^5.0` with the Oxlint / Vite+ move                           | Low–medium: couples to toolchain lane                                           |
| A16 | externa-core    | add `laravel/pao` `^1.0.6` when agent output is needed                                        | Low                                                                             |

## Reviewed keep reasons (already in the baseline JSON)

| Product         | Dependencies                                      | Reason                                                                              | Review by             |
| --------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------- |
| externa-core    | Node 24, i18next 26 / react-i18next 17, Vite+ 1.5 | Release-lane migration; SDK keeps its own Node/TS contract                          | 2027-01-31            |
| externa-core    | `qiick/excubia-core` absent                       | F26 adoption tracked in externa-core#853                                            | 2026-12-31            |
| excubia-app     | `qiick/excubia-core` shape                        | Dashboard already requires the package; scheduled self-check is a separate adoption | 2027-05-01            |
| externa-core    | `nuwave/lighthouse`, `laravel/pulse`              | Product-only capabilities                                                           | n/a (capability rows) |
| signaculum-core | LDAP stack                                        | Directory product surface                                                           | n/a                   |

## Updating this page

1. Change the fleet range in `standards/dependency-baseline.json` first.
2. Refresh the product columns from `develop` (Contents API or a clean clone).
3. Move a row from **align** to **keep** only with `reason`, `decision` and
   `review_by` in the baseline `exceptions` (or the product's
   `qiick-standards.json` `dependencyBaseline.divergences`).
4. Do not make the report blocking until the alignment PRs have landed.

See also: [package matrix](package-matrix.md), [stack](../standards/rules/stack.md),
[dependency register (packages)](../standards/rules/dependencies.md),
[standards README — fleet dependency baseline](../standards/README.md#fleet-dependency-baseline).
