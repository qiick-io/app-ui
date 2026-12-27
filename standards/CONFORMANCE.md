# Fleet conformance suite

Every core-hardening decision ships with a check. Binding decision:
[2026-11-20 Core hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md).

The suite lives in `standards/php/conformance/`, is synced into each product's
`tests/Conformance/` by `scripts/sync-standards.mjs`, and runs against a freshly
migrated database plus the built config. Engine-dependent checks (column types,
unique-with-empty-string, case-sensitive issuer) run on **PostgreSQL and MySQL**
via the reusable [`.github/workflows/conformance.yml`](../.github/workflows/conformance.yml).

## Product setup

1. Sync the standards pack (`php: true` in `qiick-standards.json`).
2. Fill `qiick-standards.json` → `conformance` with scalars (user model, table
   names, feature flags). See the example below.
3. Implement behaviour hooks in the repo-owned `tests/Conformance/hooks.php`
   (written once, never overwritten).
4. Call the reusable workflow (or `vendor/bin/pest --group=conformance` on each
   engine).
5. Skip a check only with a divergence object:

```json
{
    "conformance": {
        "userModel": "App\\Models\\User",
        "publicIdColumn": "public_id",
        "apiPrefix": "api/v1",
        "usesSpatieTeams": true,
        "usesLaravelAccess": false,
        "hasOrganisations": true,
        "hasUserGroups": true,
        "hasPrincipals": true,
        "hasApiKeys": true,
        "hasSettings": true,
        "hasUserIdentities": true,
        "hasPhoneNumbers": false
    },
    "divergences": {
        "C3": {
            "reason": "IdP-only product; identities live upstream",
            "decision": "knowledge/decisions/2026-11-19-fleet-core-schema",
            "review_by": "2027-05-01"
        }
    }
}
```

An expired `review_by`, an unknown check id, or a divergence whose check now
passes all fail the suite (C37).

Add `"engines": ["mysql"]` or `["pgsql"]` to a divergence that only one engine needs.
`mysql` covers MariaDB. The check runs as usual on the other engine. `engines` is
either a non-empty JSON list or left out (every engine); `null`, a string or an
object such as `{"0": "mysql"}` fails the suite. Every
engine still fails an expired or unknown divergence scoped to another engine, and an
object key that is neither another check's lowercase kebab-case name
(`fortify-registration`) nor exactly `C<digits>` fails instead of being ignored
(`C-999`, `" C11"`, look-alikes such as `Cſ11`).

The [F34 ASVS register](rules/security.md#f34-asvs-50-l2) is validated by
standards drift. UI conformance targets [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/)
and uses [the shared browser workflow](../docs/accessibility.md) for the
checks that need a rendered page and product interaction.

### Principal tenancy (C2)

Products with organisations require an `organisation_id` on every organisation-scoped
principal. Instance principals can use `NULL`. A tenant-only schema can enforce
the rule with a non-nullable column. Laravel Access uses a nullable column with
an organisation rule. With `access.principals.organisation_required` enabled,
Access installs a named `CHECK` on PostgreSQL, MySQL and MariaDB, or triggers on
SQLite. C2 follows the Access schema contract for column nullability. [Access schema contract](https://github.com/qiick-io/laravel-access/blob/b55818cfab75b0cb1507b4fb798db9ec56054b04/src/Laravel/AccessSchema.php).

C2 probes the migrated schema when the column is nullable. It attempts to
insert a membership principal and, when configured as an organisation-scoped
type, a `service` principal without an organisation. The database must reject
each insert through its organisation rule. C2 rolls back the probes. A custom
`CHECK` should identify the organisation rule in its constraint name.

## Proofs in app-ui

`standards/php/conformance-harness/` is a Testbench project. Every check has been
seen to go **RED** on a deliberately broken fixture and **GREEN** on a correct
one (`composer test` in that directory; CI matrix covers SQLite, PostgreSQL,
MySQL and MariaDB).

## Check catalogue

| Id  | Tag       | Asserts                                                                                                                                                                                                                       | Decision                                                                                                                                                                |
| --- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | schema    | `users` baseline (bigint id, public UUID, username, locale, timezone UTC, nullable password, soft deletes, is_active, last_login_*, Fortify 2FA)                                                                              | [fleet-core-schema](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-fleet-core-schema.md)                                                      |
| C2  | schema    | No `users.organisation_id`; organisation UUID PK; membership UNIQUE; organisation-scoped principals require an organisation (instance principals may have none)                                                               | [principal-organisation-required](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-22-principal-organisation-required-in-multi-tenant-products.md) |
| C3  | behaviour | `user_identities` case-sensitive UNIQUE(issuer,subject); no `users.oidc_sub` (PG+MySQL)                                                                                                                                       | [fleet-core-schema](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-fleet-core-schema.md)                                                      |
| C4  | config    | `permission.teams` and `team_foreign_key=organisation_id` when teams are used                                                                                                                                                 | [fleet-core-schema](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-fleet-core-schema.md)                                                      |
| C5  | schema    | Spatie team columns are UUID; `model_id` stays bigint (PG+MySQL)                                                                                                                                                              | [fleet-core-schema](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-fleet-core-schema.md)                                                      |
| C6  | schema    | Spatie tables + soft-deleted `user_groups` + unique pivots                                                                                                                                                                    | [roles-groups](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-roles-groups-initial-admin-and-username.md)                                     |
| C7  | behaviour | Soft-deleted group grants no permission                                                                                                                                                                                       | [roles-groups](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-roles-groups-initial-admin-and-username.md)                                     |
| C8  | behaviour | Global role definitions cannot duplicate via the NULL-unique hole                                                                                                                                                             | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C9  | schema    | `principals` UUID shape; every user has one principal                                                                                                                                                                         | [fleet-core-schema](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-fleet-core-schema.md)                                                      |
| C10 | schema    | API key ownership via principal; `owner_principal_id` / `owner_id` / `principals.user_id` never cascade-erase                                                                                                                 | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C11 | schema    | API key columns (`public_id`, or the column named by `apiKeysPublicIdColumn`); `expires_at` and `previous_key_valid_until` are dateTime, not MySQL TIMESTAMP (PG+MySQL)                                                       | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C12 | schema    | Activity morphs `string(64)`; nullable indexed `organisation_id`                                                                                                                                                              | [fleet-core-schema](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-fleet-core-schema.md)                                                      |
| C13 | behaviour | Activity `properties.api_key_id` holds the public UUID                                                                                                                                                                        | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C14 | schema    | Scoped settings NOT NULL + 4-column UNIQUE                                                                                                                                                                                    | [fleet-core-schema](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-fleet-core-schema.md)                                                      |
| C15 | behaviour | Duplicate `scope_id=''` instance settings fail (PG+MySQL)                                                                                                                                                                     | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C16 | schema    | `notifications`, `sessions`, `passkeys` present                                                                                                                                                                               | [fleet-core-schema](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-fleet-core-schema.md)                                                      |
| C17 | behaviour | Erasure anonymises; no cascade of keys/audit; unique tombstones                                                                                                                                                               | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C18 | config    | `config/super_admin.php` exposes the four `INITIAL_SUPER_ADMIN_*` keys                                                                                                                                                        | [roles-groups](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-roles-groups-initial-admin-and-username.md)                                     |
| C19 | behaviour | Initial-admin seeder: no known default outside local/testing; never modifies                                                                                                                                                  | [roles-groups](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-roles-groups-initial-admin-and-username.md)                                     |
| C20 | behaviour | Machine errors expose `error`; JSON without Accept on `/api/*` and `/mcp`                                                                                                                                                     | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C21 | behaviour | `Content-Language` on success and error                                                                                                                                                                                       | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C22 | behaviour | Pagination keys `data` / `links` / `meta`                                                                                                                                                                                     | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C23 | behaviour | 429 throttle headers                                                                                                                                                                                                          | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C24 | behaviour | `X-Request-Id` preserved/replaced and logged                                                                                                                                                                                  | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C25 | behaviour | `Idempotency-Key` replay                                                                                                                                                                                                      | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C26 | file      | OpenAPI 3.1.x (F39; found through `openApiPath` or `resources/openapi/*-v<N>`) covers every named `api/v1` route as an exact path+method pair, and every documented `api/v1` operation has a route (honours `servers` prefix) | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C27 | behaviour | Standard Webhooks outbound shape                                                                                                                                                                                              | [shared-packages](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-shared-packages-for-api-keys-and-outbound-http.md)                           |
| C28 | behaviour | SSRF guard + `CURLOPT_CONNECT_TO` pin                                                                                                                                                                                         | [shared-packages](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-shared-packages-for-api-keys-and-outbound-http.md)                           |
| C29 | behaviour | Team switch clears cached roles/permissions; skipped only when `permission.teams` is off; red when teams are on with a wrong declaration or key                                                                               | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C30 | behaviour | Instance super-admin with zero organisations (not Spatie null-team)                                                                                                                                                           | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C31 | behaviour | API resources expose public UUIDs only                                                                                                                                                                                        | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C32 | behaviour | Encrypted casts + `APP_PREVIOUS_KEYS`; `key_hash` is a versioned SHA-256 digest (`$sha256$v=1$<hex>`; legacy plain hex verifies only)                                                                                         | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C33 | file      | No `.frozen` before the first stable `v*` tag                                                                                                                                                                                 | [migrations-freeze](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-migrations-freeze-at-first-stable-release.md)                              |
| C34 | file      | No `add_`/`alter_`/`drop_` migrations before the first stable tag                                                                                                                                                             | [migrations-freeze](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-migrations-freeze-at-first-stable-release.md)                              |
| C35 | file      | `graphify-out/` ignored                                                                                                                                                                                                       | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C36 | file      | Never call `permission:setup-teams`                                                                                                                                                                                           | [fleet-core-schema](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-fleet-core-schema.md)                                                      |
| C37 | file      | Divergence metadata: reason, decision, review_by; no unknown/expired/stale (including a declared hook reduced to a no-op); each check is isolated                                                                             | [core-hardening](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-20-core-hardening.md)                                                            |
| C7  | behaviour | Soft-deleted group grants no permission                                                                                                                                                                                       | [roles-groups](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-roles-groups-initial-admin-and-username.md)                                     |
| C71 | behaviour | `events_enabled`, `register_permission_check_method` off, runtime `Gate::before` probe; resolver clear + API actor denied proved (usesLaravelAccess)                                                                          | [laravel-access](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-22-laravel-access-package.md)                                                    |
| C72 | schema    | When teams are really on: `team_foreign_key=organisation_id` and UUID team columns (usesLaravelAccess; skips when teams are off, e.g. externa 1.x)                                                                            | [laravel-access](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-22-laravel-access-package.md)                                                    |
| C73 | behaviour | Expired group membership grants nothing, proved via probe (usesLaravelAccess)                                                                                                                                                 | [laravel-access](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-22-laravel-access-package.md)                                                    |
| C74 | behaviour | Role/group/membership activity properties use public UUIDs only, proved via probe (usesLaravelAccess)                                                                                                                         | [laravel-access](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-22-laravel-access-package.md)                                                    |
| C75 | schema    | Access group tables (incl. `organisation_id` / `is_instance` XOR) + bidirectional Spatie allowlist; migration scan (usesLaravelAccess)                                                                                        | [laravel-access](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-22-laravel-access-package.md)                                                    |
| C76 | schema    | Every foreign key is served by an index: its columns lead an index, unique index or primary key of its table (every engine; packages run the same `SchemaInspector::foreignKeysWithoutIndex()` in their own suite)            | [fleet-conventions](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-24-fleet-conventions.md)                                                      |
| C78 | behaviour | `users.email` unique case-insensitively on every engine (a raw case-variant insert fails); the user model stores email lower-cased and trimmed (`NormalisesUserEmailTrait`); `fortify.lowercase_usernames` on                 | [fleet-core-schema](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-fleet-core-schema.md)                                                      |
| C79 | schema    | `users` date columns are `dateTime`, not MySQL `TIMESTAMP` (MySQL and MariaDB; skipped elsewhere, so a divergence never looks stale)                                                                                          | [fleet-conventions](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-24-fleet-conventions.md)                                                      |
| C77 | behaviour | A product policy grants a super-admin exception to the web actor and denies it to a scoped API actor for the same user, ability and subject (usesLaravelAccess)                                                               | [laravel-access #49](https://github.com/qiick-io/laravel-access/issues/49)                                                                                              |
| C80 | behaviour | API instants (every `*_at` key and every date-and-time string in the `apiTimestampPayloads` hook's payloads) are RFC 3339 §5.6 `date-time` in UTC (`Z` / `+00:00`)                                                            | [2026-12-10 standards](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-12-10-security-and-release-standards-decisions.md)                            |
| C81 | behaviour | Language tags from the `publicLanguageTags` hook are BCP 47 (RFC 5646 §2.1) `language[-Script][-REGION][-variant]` in canonical case                                                                                          | [2026-12-10 standards](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-12-10-security-and-release-standards-decisions.md)                            |
| C82 | behaviour | The `timeZoneRules` hook's rules accept every IANA zone of the shared fixture and refuse offsets, abbreviations, wrong case and unknown names                                                                                 | [2026-12-10 standards](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-12-10-security-and-release-standards-decisions.md)                            |
| C83 | behaviour | With `hasPhoneNumbers`: the `phoneNumberRules` hook's rules accept E.164 only (`+`, country code 1–9, ≤ 15 digits); skipped otherwise                                                                                         | [2026-12-10 standards](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-12-10-security-and-release-standards-decisions.md)                            |
| C84 | file      | A product that exposes `POST /mcp` has the fresh-install MCP OAuth connect test at `tests/BrowserMcp/McpOAuthConnectBrowserTest.php`. The required browser CI check runs the actual flow.                                     | [2026-12-21 decision](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-12-21-mcp-e2e-required.md)                                                     |
| C85 | behaviour | Branding upload validation accepts a real PNG and rejects SVG, compressed SVG and mismatched extensions.                                                                                                                      | [Raster branding decision](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-12-06-raster-branding-uploads.md)                                         |
| C86 | behaviour | A Laravel product renders a transactional mail and the header `<img>` is an absolute HTTPS PNG or JPEG rooted in `APP_URL`, with alt text. The check fails rather than reporting not applicable.                              | [app-ui #486](https://github.com/qiick-io/app-ui/issues/486)                                                                                                            |

Source of the ordered list: merged OpenCode cross-review §5 and Cursor cross-review §5
(2026-11-20), with Cursor's `permission:setup-teams` check kept as C36 and the
divergence meta-check as C37. C71–C75 are AC13–AC17 from the laravel-access
standards review (2026-11-22), numbered after C70.

## Runner isolation (C3 / C37)

Each check runs inside a transaction or SAVEPOINT (`SchemaInspector::isolate`). A
failing probe (for example a foreign-key error) cannot abort the outer Pest
transaction on PostgreSQL and leave later checks — C37's stale-divergence scan
included — blind. C3 creates a real fixture user before its case-sensitivity
inserts; it no longer hard-codes `user_id=1`.

## Behaviour hooks

C37 only re-runs checks that declare a divergence. Most presence-only behaviour
hooks left as a no-op **without** a divergence (for example an empty
`assertTeamSwitch`) stay green: proving they exercise real product behaviour is
the product's responsibility.

**Exception — C71 / C73 / C74:** these use `ConformanceHooks::requireProved()`.
The hook receives a `ConformanceBehaviourProbe` and must call `$probe->pass()`
after exercising the real path. An empty no-op stays red.

**Probe limit:** a hook that recognises it is being tested (for example
`instanceof ConformanceBehaviourProbe` then `$probe->pass()` with no real
detach / expiry / activity exercise) stays green. The probe is not a substitute
for reviewing the product hook body.

**Fixture user (C3):** the case-sensitivity probe needs one `users` row. The
runner creates it with the factory of `conformance.userModel`; a user model
without a factory returns a created user (or its key) from a `fixtureUser`
hook instead. Only when neither exists does it insert a minimal row, which
fails on any extra `NOT NULL` column without a default (excubia's
`first_name`).

## Wire formats (C80–C83)

Convention F53 ([conventions.md](rules/conventions.md#f53-wire-formats)). The
shared predicates and fixtures live in `Support/FormatContract.php`
(`isRfc3339UtcInstant`, `isBcp47LanguageTag`, `isIanaTimeZone`,
`isE164PhoneNumber`, and a `VALID_*` / `INVALID_*` list for each). A product's
own tests may use them; the harness proves every fixture against its predicate.

- **C80** `apiTimestampPayloads`: return decoded JSON of real API responses,
  e.g. `[test()->actingAs($user)->getJson('/api/v1/projects')->json()]`. The
  check walks every payload; each non-null `*_at` value and every other string
  that starts like a date and a time must be a UTC RFC 3339 instant. Date-only
  strings are left alone. A payload with no instant at all fails, so the hook
  cannot pass by returning an empty list.
- **C81** `publicLanguageTags`: return the tags the product offers in locale
  settings and emits in `Content-Language` (read them from the same config the
  middleware uses).
- **C82** `timeZoneRules`: return the validation rules of the real time zone
  field (the FormRequest's or the shared trait's rules, not a copy).
- **C83** `phoneNumberRules`, only with `conformance.hasPhoneNumbers: true`:
  the rules of the real phone field. Without the flag the check is skipped.

The empty string is not in the zone or phone fixtures: whether a field is
required is the product's choice.

## Transactional mail logo (C86)

Decision: [app-ui #486](https://github.com/qiick-io/app-ui/issues/486). Every
Laravel product sends mail: `artisan` is enough, because Laravel loads the
framework mail config when `config/mail.php` was never published. An exception
uses the usual divergence. C86 renders a product transactional mail through the
required `transactionalMailHtml` hook, which must return a real notification or
mailable the product sends. A sender without that hook fails. The check parses
the HTML, takes the `<img>` inside the outermost mail layout `table.content`
header cell (not a body heading or a nested `table.content`), requires a real `alt` attribute, and requires an absolute `https://`
URL rooted in `APP_URL` (HTTPS even when `APP_URL` is HTTP, including an
`APP_URL` path prefix). It then reads the public file or a cookie-free
in-process GET of the advertised HTTPS origin and requires bytes that fully
decode as PNG or JPEG, including the JPEG end-of-image marker or the PNG IEND
chunk, so an extensionless branding route passes only when it actually serves a
raster logo. A body-only image, a missing `alt`, `data-alt`,
a login page, HTML from another origin, a truncated JPEG, a missing file, SVG,
WebP, a relative URL, HTTP, or another host fails. The check is not applicable
only when the app is not a Laravel sender.

## Access-package checks (C71–C75, C77)

Set `conformance.usesLaravelAccess: true` when the product adopts
`qiick/laravel-access`. Until then these checks are no-ops.

- **C71:** `permission.events_enabled === true`,
  `permission.register_permission_check_method === false`, and a runtime
  `Gate::before` probe (a Spatie-shaped `GenericUser` must be denied);
  proved hooks `assertRoleDetachClearsResolver` and
  `assertApiActorDeniedSuperAdmin`.
- **C73:** proved hook `assertExpiredMembershipGrantsNothing`.
- **C74:** proved hook `assertAccessActivityUuidOnly`.
- **C75:** package group-table shape (including `name` unique, `expires_at` /
  `user_id` / `role_id` indexes, nullable `organisation_id`, `is_instance`, and
  the XOR that `is_instance=true` only with `organisation_id` NULL); Spatie
  tables must match the column allowlist on the **migrated** database in both
  directions (unexpected columns, missing required columns/types/indexes);
  migration text (literal / variable `Schema::table`, `ALTER TABLE`, sprintf /
  concatenation heuristics) is only an extra signal. Comments are stripped so
  examples do not false-positive. Externa 1.x keeps the columns unused
  (`is_instance=false`, `organisation_id` null) with teams off.
- **C77:** the `policySuperAdminDecisions` hook returns the actual verdicts
  `['web' => $isWebAllowed, 'api' => $isApiAllowed]` from a real product policy.
  Use the same super-admin, ability and subject in both calls. Choose a policy
  whose super-admin exception is necessary for that subject and give the API
  credential the ordinary scopes needed to reach it. Evaluate it with
  `Gate::forUser($actor)->allows($ability, $subject)` under both the web session
  and the verified API actor context, then restore the actor and guard state.
  The runner requires `true` for web and `false` for API. The product hook
  supplies the fixture and is reviewed to ensure both calls reach the policy.

Source: `knowledge/projects/qiick/packages/laravel-access-standards-review.md`
§3.3.

## Branding images (C85)

C85 runs the upload rules from the standard instance, organisation and project creation form requests.
Products that accept branding uploads declare `conformance.hasBrandingUploads: true`. If C85 cannot find
conventional rules, it requires the `brandingImageValidators` hook. File-library selection also requires
that hook. Return an array keyed by field or entry point. Each callable takes an
`Illuminate\Http\UploadedFile` fixture and returns whether the real branding path accepts it. Use
`public_favicon` or `public_favicon_id` as the key for favicon validation so C85 also checks a valid ICO.

C85 covers the upload or selection validation boundary. Product tests cover serving headers and the
default branding fallback when an unsupported value was saved before the upgrade.

The raster-only branding change first shipped in
[Instituta's upload rules](https://github.com/qiick-io/instituta-core/commit/6762b18ad3705e724298d9b4cc2df317dedefc0f).
