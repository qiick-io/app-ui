# API keys

**Registry:** `api-key-form`, `api-key-scope-picker`, `api-key-effective-access`, `mcp-oauth-consent`, `api-key-secret-dialog`, `api-key-list-row`, `api-key-detail-drawer`, `api-key-scopes`; around them `data-table`, `drawer`, `sheet`, `confirm-destructive-dialog`, `page-empty-state`.

**Package:** contract mechanics (issue, parse, verify, scopes, IP allowlist, rotation grace, RFC 6750 refusals) live in [`qiick/laravel-api-keys`](https://github.com/qiick-io/laravel-api-keys) (`v0.1.0`). Products own models, migrations, scope enums, tenancy and HTTP middleware. Binding decision: [2026-11-19 shared packages](https://github.com/LucaGiardi20/knowledge/blob/main/decisions/2026-11-19-shared-packages-for-api-keys-and-outbound-http.md).

**Reference:** Excubia’s `resources/js/pages/settings/api-keys.tsx` for composing the registry form, secret dialog, list columns and revoke confirmation. See [settings.md](settings.md) for placement and [api.md](api.md) for API conventions.

The API key screen is the most security-sensitive screen a qiick product ships, and in an AI-first product it is the door agents come through: what a key may do is what an agent may do. Every product implements the same baseline, so a key means the same thing everywhere and an agent holding one can reason about it the same way in every product.

## Storage

One `api_keys` table with these columns, named exactly like this:

| Column                     | Type                         | Note                                                                                                    |
| -------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------- |
| `uuid`                     | uuid                         | public id for APIs and audit `api_key_id`; `ulid` where the app uses ulids, declared as a divergence    |
| `name`                     | string                       | what uses the key, so it can be found when it has to be rotated or revoked                              |
| `key_prefix`               | string, indexed              | non-secret lookup half (`{product}_` + `live` or `test` + `_{id}`), shown in the list                   |
| `key_hash`                 | string                       | versioned SHA-256 of the **whole** presented token (`$sha256$v=1$<hex>`); the plaintext is never stored |
| `owner_principal_id`       | FK                           | the identity the key acts as (on delete: restrict or null + revoke job; never silent cascade)           |
| `created_by`               | FK, nullable                 | who issued it, kept apart from the owner on purpose                                                     |
| `scopes`                   | json                         | `<resource>:<action>` strings, see below                                                                |
| `ip_allowlist`             | json, nullable               | addresses and CIDR ranges; null/empty allows every address; malformed entries deny                      |
| `rate_limit_per_minute`    | unsigned int, nullable       | null falls back to `config('api-keys.default_rate_limit_per_minute')` (60; `0` = off); form validation max **10000** |
| `expires_at`               | datetime, nullable           | required for new keys, nullable for legacy keys. Store a UTC datetime (`DATETIME` in MySQL).            |
| `last_used_at`             | timestamp, nullable          | written quietly by the authenticator                                                                    |
| `last_used_ip`             | string, nullable             | last client IP recorded with usage                                                                      |
| `revoked_at`               | timestamp, nullable, indexed |                                                                                                         |
| `previous_key_hash`        | string, nullable             | full-token hash replaced by the last rotation, valid until the next column                              |
| `previous_key_valid_until` | datetime, nullable           | end of the rotation grace window; future-dated datetime, never MySQL `TIMESTAMP`                        |

- The token is `{product}_{live|test}_{id}{secret}`: a three-letter product prefix, `live` or `test`, an 8-character public id, then a 32-character secret (A–Za–z0–9, ≥160 bits CSPRNG). There is **no** underscore between id and secret. The stored `key_prefix` is `{product}_{live|test}_{id}` (for example `exc_live_7fK2pQ9x`). The server looks the row up by `key_prefix` and compares the SHA-256 of the **entire** presented token with `hash_equals()`, against `key_hash` and, while `previous_key_valid_until` is in the future, `previous_key_hash`. Each stored digest names its algorithm and format version (`$sha256$v=1$<hex>`, laravel-api-keys#130) and is checked in its own format; a plain 64-hex digest written before the tag is accepted for verification only, and any other format fails closed.
- A key never grants more than its owner can do: every request is checked against the owner's permissions **and** the key's scopes. Deactivating the owner stops their keys.
- Column names are part of the baseline. A product that needs more (a tenancy column, a separately displayed prefix) **adds** a column; it never renames `key_prefix` / `key_hash` or replaces `scopes`.

## Product prefixes

| Product    | Prefix | Production token starts with |
| ---------- | ------ | ---------------------------- |
| Externa    | `ext`  | `ext_live_`                  |
| Excubia    | `exc`  | `exc_live_`                  |
| Signaculum | `sig`  | `sig_live_`                  |
| Instituta  | `ins`  | `ins_live_`                  |
| Foruli     | `for`  | `for_live_`                  |

Test keys use the same prefix followed by `_test_`.

## Permission vocabulary

A scope is a resource and an action, nothing else:

```
^[a-z][a-z0-9-]*:(read|write)$
```

- The resource is a product noun in kebab-case (`posts`, `audit-logs`, `users`). REST and MCP use the same scope for the same operation. An API key with any valid resource scope can connect to an enabled MCP server. Each tool checks its own resource and action at discovery and invocation, along with the principal's current permissions and record perimeter.
- **`write` implies `read`** on the same resource. A key stores one scope per resource, the highest it holds (`posts:write`, never `posts:read` next to it); the server checks `read` as "`read` or `write`".
- Whitespace, wrong case, duplicates or values outside the product vocabulary fail closed to an empty set (`403 insufficient_scope`), never a silent trim or a `401`.
- No `read_only` boolean, no `canWrite` flag, no per-feature enum (`files_scope: none | read | all`) carrying permission meaning: each of those is a resource with `read` or `write`.
- The product lists its resources once, as a string-backed `ApiKeyScopeEnum` whose values are the scopes; `StoreApiKeyRequest` accepts only those values (`Rule::enum`) and nothing outside the pattern reaches the database.
- Use the [permission and API scope catalogue](permission-catalogue.md) to choose shared resource names and explicitly map each scope to grantor permissions.
- A product that needs a third action proposes it in app-ui first, as a change to this page, before using it.

### Product exceptions

- **Instituta.** A read-only key with `brain:read` may call `instituta_feedback` to file a gap report. Filing the report leaves the brain unchanged and counts toward the key’s existing rate limit of 60 requests per minute by default.

## Behaviour

1. **The secret is shown once.** The create and rotate responses carry the plain-text key once (`flash.plain_text_api_key`), and the screen shows it in `ApiKeySecretDialog`. It is never stored, logged, put in the activity log or sent again; a lost key is rotated, not retrieved. Presented tokens must never appear in exception messages, JSON bodies, logs, telemetry or `__debugInfo`.
2. **Rotation** issues a new secret for the same key: same row, `uuid`, `key_prefix` (canonical keys), scopes and audit trail. The old full-token hash moves to `previous_key_hash` and keeps working until `previous_key_valid_until` (`config('api-keys.rotation_grace_hours')`, 24 by default, ceiling `api-keys.rotation_max_grace_hours` = 168; invalid, negative or above-max values become **0**, no grace). An integration can switch without downtime. Without rotation, the only answer to a leak is to break the integration. Products persist all four columns (`key_prefix`, `key_hash`, `previous_key_hash`, `previous_key_valid_until`) unconditionally under `lockForUpdate`.
3. **Revocation is immediate** and keeps the row: `revoked_at` is set, `previous_key_hash` is cleared (a revoked key has no grace window), and the key stays in the list and the audit trail. Keys are never deleted from the screen.
4. **Every create, rotate and revoke is in the activity log**, `activity('api-keys')->causedBy($actor)->performedOn($apiKey)`, with the events `created`, `rotated`, `revoked` and the name and scopes as properties. Every activity written **under** a key carries `api_key_id` set to the key's public UUID via `Qiick\ApiKeys\ApiKeyAuditProperties::withApiKeyId` (never the internal bigint). The model's own logging excludes `key_hash` and `previous_key_hash` ([logging-and-audit.md](logging-and-audit.md)).
5. **Expiry is notified** to the owner (and to the issuer when it is someone else) seven days before `expires_at`, as a database notification (the bell, [notifications.md](notifications.md)) and a mail. A daily scheduled command picks the keys that expire between seven and eight days from now, so each key is notified once without extra state.
6. **`last_used_at` / `last_used_ip` are recorded** by the authenticating path, throttled by `config('api-keys.usage_throttle_seconds')` (60 by default). When `api-keys.usage_bypass_throttle_on_ip_change` is true (default), a changed client IP writes immediately so the allowlist trail stays current.
7. **Expired and revoked keys fail closed**, with the same response shape in every product: `401`, `WWW-Authenticate: Bearer error="invalid_token"` and `{"message": "…", "error": "invalid_token"}`. Format-miss and hash-miss share one generic message (enumeration resistance); after a successful match, revoked and expired may use distinct messages. A missing or empty usable scope is `403` with `"error": "insufficient_scope"` (and the required `scope` when one was asked); an address outside `ip_allowlist` is `403` with `"error": "ip_not_allowed"` and **no** `WWW-Authenticate`; the per-key rate limit is `429` with `Retry-After` ([api.md](api.md)).

### Server side

Contract code comes from `qiick/laravel-api-keys` (`TokenCodec`, `ApiKeyAuthenticator`, `RotationService`, `ScopeSet`, `IpAllowlist`, `ApiKeyRejectionException`). Product write paths stay thin ([`standards/rules/backend.md`](../standards/rules/backend.md)): `StoreApiKeyRequest` → `ApiKeyData` → `CreateApiKeyAction`; `RotateApiKeyAction` and `RevokeApiKeyAction` for the two row actions; `ApiKeyPolicy` decides who may manage which keys; product middleware (or a thin adapter) calls the package authenticator, then records usage. The REST API and the MCP server authenticate through the same path. Tests prove: the plaintext is not in the database, the activity log or a second response; an expired, a revoked and an unknown key get the same `401` error code; the previous secret works inside the grace window and not after it; `write` satisfies a `read` check and `read` does not satisfy `write`; IP refusal returns `ip_not_allowed`.

### Effective access

Every product implements an `ApiKeyEffectiveAccessService` for the create preview and saved key rows or details. For each exposed operation, intersect the selected or stored scopes (respecting write-implies-read) with the key owner's or agent principal's **current** permissions. Reuse the authorization checks that protect the operation, including the key's role or perimeter when applicable and any switches that disable the operation. Describe conditional access with the relevant limit, for example “Can read files in the selected folders.” A revoked or expired key or an inactive principal has no effective access. Include meaningful denials such as approval, security settings and impersonation when the product has those capabilities.

The service returns `array{can: string, cannot: string}` with complete, localized sentences, for example:

```json
{
    "can": "This key can read the brain and open change proposals.",
    "cannot": "It cannot approve proposals, change settings or act as you."
}
```

Return the same object as `effective_access` on each saved item. The create drawer fetches it from a same-origin, authenticated GET endpoint using `scopes[]` and the selected role, principal or perimeter identifiers where applicable. Apply the same authentication and authority to preview a principal or perimeter as to issue a key for it. Validate each input with the create vocabulary, accept an empty scope selection and return JSON with `Cache-Control: private, no-store`. The endpoint has no issuance side effects. Keep key material out of both the request and response. Compute descriptions again on every preview or saved-key response, and keep request-time authorization in place.

### Expiry policy

The default for a new key is 90 days from now. The maximum is 365 days from issuance, inclusive. Measure durations as 24-hour days from a UTC instant, then project the form's default and bounds into the chosen time zone. A date-only picker uses the resulting local date, which the server resolves to the start of that date in the same zone.

Require `expires_at` on every issuing surface. Resolve it to an instant, reject missing, unparseable, past or over-limit values, and persist the accepted value in UTC. The server uses its own clock and applies the same checks to API requests and form submissions. Follow the [date picker rules](date-picker.md) for skipped or repeated wall times. Existing rows without an expiry may still be read and shown as **Never**.

## Screen

Use the [settings navigation rules](settings.md#navigation) to choose one home for **API keys**. Match the Inertia page to the route (`settings/api-keys` renders a page under `pages/settings`, and `admin/api-keys` renders a page under `pages/admin`).

The items are separate so they fit either place:

| Item                       | What it is                                                                                                            |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `api-key-form`             | `ApiKeyForm`: shared create fields in a fixed order (see [Common create shape](#common-create-shape)).                |
| `api-key-scope-picker`     | `ApiKeyScopePicker`: a labelled Select per resource with No access and the available Read / Write choices.            |
| `api-key-effective-access` | `ApiKeyEffectiveAccessPreview` for the live drawer preview and `ApiKeyEffectiveAccess` for a saved key.               |
| `api-key-secret-dialog`    | `ApiKeySecretDialog`: the show-once secret after create and rotate.                                                   |
| `api-key-list-row`         | `useApiKeyColumns()` for `DataTable`, `ApiKeyStatusBadge`, `ApiKeyRowActions` (rotate, revoke), `ApiKeyRevokeDialog`. |
| `api-key-detail-drawer`    | `ApiKeyDetailDrawer`: a saved key's status, usage, scopes and full effective-access summary.                          |
| `api-key-scopes`           | `lib/api-key-scopes.ts`: the pattern, `apiKeyAccessLevel()`, `withApiKeyAccessLevel()`, `apiKeyStatus()`.             |
| `mcp-oauth-consent`        | `McpOAuthConsent`: the MCP OAuth consent body (see [MCP OAuth consent](#mcp-oauth-consent)).                          |

### Common create shape

Every product's **Create API key** drawer mounts the shared registry `ApiKeyForm` and passes **product data only** (resources with labels and grantable actions, default expiry, owner/tenancy `children`, perimeter `afterPermissions`). Products never keep a forked copy of the form markup; install `@qiick/api-key-form` and list it under `requiredItems`. Drawer chrome (fixed header and footer, scrolling `DrawerBody`) follows [forms.md](forms.md). Excubia is the reference composition.

1. **Intro** in the drawer description: “Name the key after the client that uses it, pick what it may do, and set a required expiry within {{maximum}} days.” (and the form's asterisks hint).
2. **Key details** — Name (help as `FieldHelp`), then `children` / shared `role` when the product issues for a role on the form.
3. **Permissions** — `ApiKeyScopePicker` with a **Set all to** control (No access / Read / Write / Maximum available) above the per-resource selects. Write and Maximum available cap each resource at the highest level the current user may grant; capped rows show that ceiling. Put `ApiKeyEffectiveAccessPreview` (“This key can…”) in `afterPermissions` after any principal or perimeter fields. Pass a URL built from the current selection so the preview refreshes as it changes. The preview keeps a constant height and scrolls inside; while the next summary loads, the previous one stays under a spinner. Pass `url={null}` when there is nothing to preview, and keep it mounted so the form does not move.
4. **Expiry** — date **and** time in the user’s IANA zone, same `DatePicker`, with the shared helper as `FieldHelp`.
5. **Restrictions** — Allowed IP addresses and Requests per minute (laravel-api-keys), help as `FieldHelp`. Omit only with `hiddenRestrictions` when the issuing endpoint cannot store them.

Sections are separated by dividers with those short titles. `children` stays after Name for owner / tenancy picks that belong with the name. Product scoping that is not that goes in `afterPermissions` under its own heading after Permissions. Instituta's **Brain access** section is the one product-specific extension of the shared form: Key for (a new or existing agent), Agent name, Widest visibility, Areas, Folder and Role, after Permissions and before Expiry. It is intended and documented here, not a divergence of the Account → API keys home; any other product section needs the same entry on this page first. Its fields follow the shared field rules, including example placeholders in the “e.g. …” form ([forms.md](forms.md#placeholders)). When a kill switch refuses Write, keep the Write option **visible but disabled** (`disabledActions`) and name the setting the administrator turns on.

Rendered parity ([browser-parity.md](browser-parity.md)) asserts the create drawer DOM against the shared `api-keys` create state so section titles, Set all to, and field order cannot drift between products again.

### Composition

- **Page:** use the [Settings record-list pattern](settings.md#cards-and-record-lists) with `FilterBar` and name search. Follow the [list empty states](list-page.md#empty-list) for first use and zero results. **Create API key** (`KeyRound` icon) is the primary action, far right in `headerActions`, and the first-use action in `PageEmptyState`.
- **List:** `DataTable` with `useApiKeyColumns({ timeZone })`: name, key prefix (`exc_live_7fK2pQ9x…`, monospace), permissions, last used ("Never used"), expires ("Never"), status (`success` Active, `warning` Expired, `muted` Revoked), row actions last. Permissions shows up to two one-line scope badges, followed by a focusable **+N** badge with a tooltip for the remaining scopes. Name stays on the left and Actions on the right when the table scrolls. Rotate shows on active keys only; a revoked key has no actions. See the playground at `#/api-key-list-row` or `#/api-key-list-row/dark`.
- **Detail:** connect `DataTable.onRowClick` to `ApiKeyDetailDrawer`. It shows the name, status, prefix, expiry, last use, all scopes, and the full `effective_access` explanation. The header and footer stay fixed while the body scrolls. Supply the same `timeZone` as the list. To change access, create a replacement key, switch the client to it, and revoke the previous key.
- **Timestamps:** last used and expires show both the date and time to the minute, in the interface language and the **user’s IANA time zone** passed as `timeZone` (same contract as [`docs/theme.md`](theme.md#formatting-and-localization)), never the browser zone alone.
- **Create:** a right `Drawer` ([forms.md](forms.md): more than ~3 fields) holding `ApiKeyForm` in `DrawerBody`, Cancel then **Create API key** in the sticky footer via `FormFooterActions`, the submit button outside the form through `form={id}`. On success the drawer closes and `ApiKeySecretDialog` opens with the secret (the one-shot dialog).
- **Permissions:** pass the actions the current user can grant as `availableActions` and initialize the form with grantable scopes only. **Every resource row requires a `description`**: one plain-language line under the label that states what the agent or client can do with that resource (matching server-side authorization exactly; never overstate) and what **No access** / **Read** / **Write** mean for that row (omit levels the select does not offer). Optional `help` and `helpLabel` add FieldHelp next to the row label when extra rules would crowd that one-line description; both must be set. The permissions FieldHelp explains the shared vocabulary. A row with no grantable actions shows a disabled **No access** select and explains why. If a selected level becomes unavailable, the row shows that level and lets the user replace or clear it. If the user cannot grant any scopes, the product explains how to get access and disables Create. Use `disabledActions` when Write must stay visible but unselectable (config kill switch). **Set all to** applies one level to every resource and never exceeds that resource's grantable ceiling; server validation stays authoritative. The picker's `onChange` receives an optional second argument `{ preset }` (`none` / `read` / `write` / `maximum`) when the change came from Set all to; a single-row change omits it. `ApiKeyForm` always writes the scopes through `onFieldChange` and, when the product needs the preset, also calls optional `onScopesChange`. Products configure these props; they never fork the form or the picker.
- **Rotate:** the row action posts straight away, without a confirmation: nothing breaks, because the old secret keeps working for the grace window. The secret dialog opens with `reason="rotated"` and `previousSecretValidUntil`.
- **Revoke:** `ApiKeyRevokeDialog` ([destructive-actions.md](destructive-actions.md)): Cancel / Revoke, no typed confirmation, since the row stays.
- **Role:** pass `role` with the assignable options, selected value, change handler and server error when keys can be issued for a role on the shared form. Excubia inherits the signed-in user's role, and Signaculum grants scopes directly, so both omit the selector. Instituta places role inside Brain access (`afterPermissions`). The product authorizes the role and every selected permission on the server.
- **Expiry:** `ApiKeyForm` sets an empty expiry to the 90-day default when it mounts, and requires a value within the [expiry policy](#expiry-policy) before submit. `DatePicker` uses the user's regional locale (`appLocale`, [date-picker.md](date-picker.md#i18n)) for the typed value and its format example, and returns `YYYY-MM-DDTHH:mm` wall time. Pass the user's IANA zone in `expiry.timeZone`. The form passes a resolved instant to `onSubmit` for issuing endpoints that accept RFC 3339 instants. It refuses skipped times and selects the earlier occurrence of a repeated time. A date-only policy sets `expiry.hasTime: false`, returning `YYYY-MM-DD`. Merge the `datePicker.*` locale keys along with `apiKeys.*`.
- **Product fields:** put owner, tenancy and other name-adjacent product data in `children`, after Name. Put Brain / perimeter scoping after Permissions via `afterPermissions`. Add product columns before the actions column in the result of `useApiKeyColumns()`. Products without IP or rate controls use `hiddenRestrictions` so the form only offers fields the issuing endpoint accepts.

```tsx
const form = useForm<ApiKeyFormValues>({
    name: '',
    scopes: [],
    expires_at: '',
    ip_allowlist: '',
    rate_limit_per_minute: '',
});
// After ApiKeyForm seeds the 90-day default into expires_at, call
// form.setDefaults(form.data) once so an untouched drawer is not dirty.
const columns = useApiKeyColumns<ApiKeyRow>({
    onRotate: rotateKey,
    onRevoke: setPendingRevokeKey,
    timeZone: accountTimeZone,
});

<UnsavedChangesGuard
    isDirty={isCreateOpen && form.isDirty}
    onDiscard={() => form.reset()}
>
    {(confirmLeave) => {
        const closeCreateDrawer = () =>
            confirmLeave(() => {
                form.reset();
                setIsCreateOpen(false);
            });

        return (
            <Drawer
                direction="right"
                open={isCreateOpen}
                onOpenChange={(isOpen) => {
                    if (isOpen) {
                        setIsCreateOpen(true);
                        return;
                    }
                    closeCreateDrawer();
                }}
            >
                <DrawerContent>
                    <DrawerHeader>
                        <DrawerTitle>…</DrawerTitle>
                        <DrawerDescription>…</DrawerDescription>
                    </DrawerHeader>
                    <DrawerBody>
                        <ApiKeyForm
                            id="api-key-create-form"
                            values={form.data}
                            onFieldChange={form.setData}
                            errors={form.errors}
                            resources={API_KEY_RESOURCES}
                            isProcessing={form.processing}
                            expiry={{ timeZone: accountTimeZone }}
                            afterPermissions={
                                <ApiKeyEffectiveAccessPreview url={previewUrl} />
                            }
                            onSubmit={submit}
                        />
                    </DrawerBody>
                    <DrawerFooter>
                        <FormFooterActions
                            primaryLabel={t('…create')}
                            primaryType="submit"
                            primaryForm="api-key-create-form"
                            isProcessing={form.processing}
                            onCancel={closeCreateDrawer}
                        />
                    </DrawerFooter>
                </DrawerContent>
            </Drawer>
        );
    }}
</UnsavedChangesGuard>

<ApiKeySecretDialog
    secret={flash.plain_text_api_key ?? null}
    keyName={issuedKeyName}
    onAcknowledge={forgetSecret}
/>
```

### The secret dialog

The one screen where a mistake cannot be undone, so `ApiKeySecretDialog` is strict. It is `SecretOnceDialog` (`secret-once-dialog`) with the API key wording; every other secret shown once (a webhook signing secret issued by the sender, for example) uses `SecretOnceDialog` directly, with its own title and announcement:

- An `AlertDialog`: Esc and the overlay do not close it. **Done** stays disabled until the user ticks "I have stored the key somewhere safe".
- The secret is in a read-only monospace field that takes focus when the dialog opens and selects its text, so it can be copied with the keyboard as well as with **Copy**; the opening and the copy result are announced in the live region. If the clipboard is unavailable, the text stays selected and the failure is announced.
- The app drops the secret from its state in `onAcknowledge` (`router.reload({ only: [...] })` or clearing the flash), so Back or a re-render never shows it again.

## MCP OAuth consent

An MCP OAuth grant uses the API key vocabulary and the same authorizer as a key, so its consent screen uses the same picker and summary. `qiick/laravel-mcp-oauth` renders the Inertia page `oauth/authorize` with the props in its `docs/consent-page.md`. The page puts `McpOAuthConsent` in the product's auth layout, titled “Connect an MCP client”:

- **Client:** “{{name}} will return you to {{host}}.”, the operator for a first-party client, and an alert when the name is self-asserted (“Check the return host before connecting.”) or the callback is loopback (“The approval returns to a program on this computer.”).
- **Organisation:** `options.organisations`, labelled with the organisation's name, never a placeholder such as “Your organisation”. One is shown as text, several as a required select. Pass `workspaceName` when the product confines a grant to a workspace.
- **Access:** `ApiKeyScopePicker` with **Set all to** and “Highest you can grant”, built from `options.scopes` by `mcpOAuthConsentResources()` and the product's API key resource labels. Only the resources the client requested get a row. A requested level the user may not grant stays visible and disabled. The user can narrow the request and never widen it. Start the form from `mcpOAuthConsentDefaultScopes(options.scopes)`.
- **This client can…:** pass `<ApiKeyEffectiveAccessPreview url={…} />` as `effectiveAccess`, built from the selected scopes and organisation, or `null` while either is missing. Set `debounceMilliseconds` to send one request for quick changes. The product's `ApiKeyEffectiveAccessService` answers it with “This client can…” wording.
- **Product choices** such as a role or collections go in `children`, after Access. Show every `options.notices` entry. With `canGrant: false`, only Deny is enabled.

The server owns the narrowing. `ConsentProviderContract::options()` offers the intersection of the scopes the client requested and the scopes the user may grant. When a client requests `write`, also offer `read`, so the user can lower it. `validate()` refuses any posted scope, organisation, role or resource outside what `options()` offered for the same request. Test both an approval of a narrowed subset and a refused wider post.

## AI access

A key an agent uses has the same resource vocabulary. Choosing a resource's write scope grants consent for the exposed writes on that resource, while the tool still checks current permissions and constraints ([ai-backend.md](ai-backend.md)). During the Excubia beta, reissue keys with explicit resource scopes after the documented database reset. Do not assign new resource access based on an old channel scope.

## Divergence

Every product's keys live under **Account → API keys**. Admins reach organisation or agent keys through a filter on that page; product fields stay in the form slot. Adopt the shared item files and keep them intact. For a temporary departure from the shared flow, use `settingsUi.divergences.api-keys-flow` in `qiick-standards.json`. Use `api-key-rotation` while the product cannot offer rotation, and `api-key-scope-model` for a transitional scope model. Divergences that place keys under Brain, Access, Admin or Organisations are void. Each entry has `reason`, `decision`, and `review_by` as described in [settings.md](settings.md#registry-drift). Use `app-ui.overrides.json` for a change to an installed registry file. See [settings adoption](settings-adoption.md) for each product's rollout.
