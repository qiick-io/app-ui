# Settings page

**Registry:** `settings-navigation`, `settings-form-actions`, `use-settings-revision`, `field`, `input`, `textarea`, `switch`, `select`, `sidebar`, `separator`, `unsaved-changes-guard`.

**Starter:** the [settings layout](../standards/templates/product/resources/js/layouts/settings/product-layout.tsx), [navigation manifest](../standards/templates/product/resources/js/layouts/settings/settings-navigation.json) and [playground](../playground/src/screens/settings.tsx) show the shared navigation wired into the responsive layout.

## Heading and layout

- Put **Settings** above the nav and content, with the localized description **Manage your account and settings.** Use the current page label for the content heading, followed by a short description of what the page controls. Use the same label in the nav and breadcrumbs.
- Link the parent **Settings** breadcrumb to **Account → Profile**, including on admin settings pages.
- Below the heading, put the secondary nav (`lg:w-48`) on the left and the content pane (`max-w-xl`, `md:max-w-2xl`, or up to 4xl for wide pages) on the right. On small screens, stack the nav above a separator and then the content.
- At `lg`, the content pane scrolls and its sticky form actions pin to the bottom of the pane. On small screens the nav and content scroll as one column so a tall menu leaves room to reach every field.

## Navigation

Every qiick product uses **one** settings map: the same groups, items, order, English labels and Lucide icons. Product-specific pages sit only in the optional product group.

- **Account:** Profile (`User`) · Security (`Shield`) · Sessions (`History`) · Connected apps (`AppWindow`) · API keys (`KeyRound`)
- **Instance:** General (`Info`) · Localization (`Globe`) · Authentication & Security (`LockKeyhole`) · Mail (`Mail`) · Appearance (`Palette`) · Sidebar (`PanelLeft`) · Performance (`Gauge`) · Integrations (`Plug`)
- **Access:** Roles (`Users`) · Permissions (`ShieldCheck`)
- **System:** Jobs (`ListTodo`) · System (`Server`)
- **AI:** Models (`Bot`) · Tools (`Wrench`) — include the AI group in every product that has AI features
- **Product domain:** at most one group, named for the domain, holding **only** truly product-specific pages (Instituta: **Brain** → Repositories). Nothing generic belongs here.

Finish the menu with **Report a Bug** (`Bug`) in the footer. Every item label must be unique across the whole settings nav (Instance keeps **General**; AI uses **Models**, never a second General).

**Instance** is the install-wide settings label in every product. Put the install theme, colours and logo under **Instance → Appearance**. Put the signed-in user's theme preference inside **Account → Profile**.

**Connected apps** are apps that have access to the signed-in account (personal OAuth / MCP grants). Put admin-level OAuth or MCP client registries in an **admin tab under Connected apps**. Each tab links to its own URL and follows [view navigation](page.md#views-tabs-under-the-header), so reload, sharing and browser history restore the selected tab. **Integrations** are outgoing connections only (webhooks, Slack, the MCP server switch). Do not add standalone **MCP**, **MCP OAuth clients** or **Webhooks** nav items.

### Shared settings field contracts

Pin these payload keys across products so catalogue drift stays visible and fixable:

| Surface | Canonical fields | Notes |
| --- | --- | --- |
| **Account → Profile** | `first_name` (required), `last_name` (nullable), `email`, `username`, `locale`, `timezone` | Theme preference stays on Profile. Product extras use documented slots (below), never replace the baseline. |
| **Instance → General** | `app_name` (nullable string), `description`, reporting URLs as the product exposes them | `name` is a write-only alias of `app_name` for older clients; store only `app_name`. IdP-only extras such as `activity_retention_days` stay on General when the product owns audit retention. |
| **Instance → Authentication & Security** | `password_policy` enum (`weak` / `medium` / `strong`), `login_max_attempts`, `two_factor_required`, plus the shared OIDC block where the product is an OIDC relying party | Discrete Signaculum-style flags (`password_min_length`, `password_require_*`, `password_reject_compromised`) map onto the enum on write and are not stored. Registration / allowed-domains / email-code login are named product exceptions. |
| **Access → Users** (drawer) | `first_name`, `last_name`, `email`, `username`, `password`, `is_active`, `role_ids[]`, `group_ids[]` | Prefer `role_ids` / `group_ids` on the wire. Products that validate with `ExclusiveSuperAdminRoleRule` still resolve ids to role **names** before that rule. Legacy `roles` name lists remain accepted. Per-user `timezone` is allowed when the product stores it on the user (union with Profile). |

### Product slots and exceptions

- **Account → Profile slots:** optional product fields may sit on Profile when they are preferences of the signed-in user (Excubia: `has_weekly_digest` and alert subscription toggles; Instituta/Externa: notification sounds). Document each slot in the product PR; do not invent a second Account nav item for them.
- **Instance → Integrations (Excubia alerts):** outgoing webhook / Slack / Telegram destinations stay on Integrations. Excubia may keep **alert threshold** fields on the same page under `can-manage-alerts` because they configure when those outgoing channels fire; they are not a second Integrations pattern and must not become a standalone nav item. Other alert UIs belong in a domain group when they are not tied to outgoing delivery.

**API keys** live only under **Account → API keys**, in sentence case. Every key type (personal, organisation, agent, instance) uses the same page, the shared `ApiKeyForm` / `SecretOnceDialog` / list row, and an admin filter for organisation or agent keys when the signed-in user may see them. Product-specific key fields go in the form `children` slot. Previous placements under Brain, Access, Admin or Organisations are void.

Every product's **Account → Security** page offers authenticator-app two-factor authentication (TOTP) and passkeys. Use the enrollment and recovery flows in [auth.md](auth.md). Passkeys use `@qiick/manage-passkeys` ([auth.md § Passkeys](auth.md#passkeys-on-account--security)).

**Instance → Mail** holds the install SMTP and sender settings and a test-email action. Every product sends mail, so the page is required: wire SMTP host, port, encryption, credentials, from name and from address, and offer **Send test email**. When a product has email templates, put them as a **tab on the same Mail page**, not a separate nav item and not a domain-group page.

Ship every standard Account, Instance, Access and System page in the manifest, each with a real Inertia page at `pages/settings/<id>.tsx` or `pages/settings/<id>/index.tsx`. Wire each to the real feature (queue jobs, system health, sidebar preferences, cache or performance options, mail, outgoing integrations) or show the shared empty state when the feature is not ready yet. Product-specific pages belong only in the domain group. Apply authorization at render time and omit groups that have no visible links for the signed-in user. Products with AI include **AI → Models** (`models`) and **AI → Tools** (`tools`). Finish with **Report a Bug**.

### Absent pages

Only **AI → Tools** may be documented under `settingsUi.absentPages` when the product has no tools UI, with `reason`, `decision` and `review_by` (`YYYY-MM-DD`). Mail, Sidebar, Performance, Integrations, Jobs, System and the other standard pages are not optional gaps: they must appear in the nav. The drift check fails when a required page is missing, when an absent entry is stale or disallowed, when two items share a label, or when a voided placement returns (API keys outside Account, Jobs or System under Access).

Every new API key requires an expiry. The shared form starts at 90 days and caps expiry at 365 days. See the [API key expiry contract](api-keys.md#expiry-policy).

## Form sections

Use `Heading variant="small"` for a title and description, followed by a `FieldGroup className="gap-6"` of `Field`s with their labels, controls, descriptions and errors. Use the shared `Switch` at its default size for booleans. Place `SettingsFormActions` at the end of the form (sticky bar wrapping [`FormFooterActions`](forms.md#footer-actions)): one primary **Save changes**, without Cancel on Save-only bars. The inline **Saved** status to its left is sufficient for a routine save. Wrap multi-section settings editors with the [unsaved-changes guard](forms.md#unsaved-changes).

Pass the form's `isDirty` to `SettingsFormActions` when it tracks changes. Save is disabled while the form is clean, including after a successful save updates the form defaults.

### Concurrent edits

A form that saves several values must not overwrite a change another administrator saved after the form was opened:

- **Page:** pass `settingsRevision` from `SettingsContract::revision()`, read before the values. Leave it out on pages with only single switches.
- **Form:** `SettingsFormActions` sends it as `settings_revision` and shows the error. A form that does not submit its inputs through Inertia's `<Form>` adds `revision` from `useSettingsRevision()` to its payload.
- **Server:** pass the value as `expectedRevision` to `set()` and turn `StaleSettingException` into a validation error on `settings_revision` that asks the user to reload the page.

After a refused or invalid save the form keeps its old revision, so a second click cannot overwrite a change the user has not seen. After a successful save it continues with the new one.

### Cards and record lists

Use the settings form layout for a singleton configuration, such as a single alert destination. Use a shared `Card` when a section is a distinct settings unit with its own status or action. Put related fields in the same section and save them together.

Use the [list page](list-page.md) with `FilterBar` and `DataTable` when users manage a collection of records with independent create, edit or remove actions. Use the [right drawer](forms.md) for a short record editor. Apply this rule even when the collection has only a few records. Multiple [webhook endpoints](optional/webhooks.md) use the list and drawer on the Integrations page. A pattern with its own documented form surface, such as [API key issuance](api-keys.md) (create drawer, then one-shot secret dialog), follows that surface.

## Integrations and Connected apps

The [playground](../playground/src/screens/settings.tsx) shows the MCP server switch at `#/mcp-settings` as content that belongs on **Instance → Integrations**.

Use a settings form with the shared `Switch` labelled **Enable MCP server** and the standard [form actions](#form-sections). Explain that enabling it lets authenticated external clients use the server. Save an instance setting through a policy-protected request requiring `can-manage-mcp`. The loader and endpoint use the same effective boolean, with a default of on. The switch reflects the saved state on reload, and Integrations remains reachable by authorized administrators when the endpoint is off.

Display the endpoint and a link to **Account → API keys** when MCP is enabled. Keep the scope picker and credential issuance on the key page. Follow the [Connected apps navigation](#navigation) for the client registry and the [server and tool authorization rules](ai-backend.md#tools) for access.

Put each integration's Test action alongside its configuration. Validate that action's own prerequisites and track its pending state separately from Save. Follow the [test action results](forms.md#test-action-results) for inline input errors and success feedback, and for probe failures in a drawer or dialog.

### Product slots on Integrations

- **Excubia alert thresholds:** outgoing webhook / Slack / Telegram destinations stay on Integrations. Excubia may keep **alert threshold** fields on the same page under `can-manage-alerts` because they configure when those outgoing channels fire; they are not a second Integrations pattern and must not become a standalone nav item.
- **Instituta Git credentials:** Instituta may keep **organisation Git credentials** (host-scoped, expiring tokens for brain repository sync) on Integrations under `can-manage-git-credentials` because they are outgoing auth for sync, not Connected apps. Do not invent a second Integrations nav item for them. Wire the MCP server switch when the install exposes MCP; webhook destinations follow the [optional webhooks pattern](optional/webhooks.md) when the product adopts multi-endpoint management.

## Registry drift

Place `settings-navigation.json` beside `resources/js/layouts/settings/layout.tsx`. See the [complete example](../playground/src/screens/settings-navigation.json). Render that JSON directly with `SettingsNavigation`. Keep Wayfinder routes, active state and access checks in the `links` prop, and take each icon from `settingsNavigationIcons` so every product uses the same Lucide glyph.

```tsx
import { Link } from '@inertiajs/react';
import {
    SettingsNavigation,
    settingsNavigationIcons,
} from '@/components/settings-navigation';
import navigation from './settings-navigation.json';

<SettingsNavigation
    navigation={navigation}
    links={{
        profile: {
            href: editProfile.url(),
            icon: settingsNavigationIcons.profile,
            isActive: isCurrentOrParentUrl(editProfile()),
        },
        'report-a-bug': {
            href: reportBugHref,
            icon: settingsNavigationIcons['report-a-bug'],
        },
    }}
    linkComponent={Link}
/>;
```

The manifest uses group IDs `account`, `instance`, `access`, `system`, `ai`, `domain` in that order. Use the canonical English labels above, the Lucide icon names in each item's `icon` field, and kebab-case item IDs (`authentication-security`, `mail`, `api-keys`, `connected-apps`, `models`, `tools`, `report-a-bug`). Keep `footer` separate from `groups`. Supply the bug-report link in `links['report-a-bug']`. The external support link opens in a new tab. Keep the English labels in the manifest, and localize the nav using `settingsNavigation.title`, `settingsNavigation.groups.<id>`, and `settingsNavigation.items.<id>`.

Set `apiKeyLocation` to `account` when the product has API keys. The drift job discovers the standard settings layout and `pages/settings/api-keys.tsx` under the app's `@/` root. Add the following to `qiick-standards.json` only for a different layout path, when the API key page splits its flow across files, or when Tools is not offered yet. The first entry in `apiKeys` is the route page.

```json
{
    "settingsUi": {
        "apiKeys": [
            "resources/js/pages/settings/api-keys.tsx",
            "resources/js/components/brain/api-key-create-dialog.tsx"
        ],
        "absentPages": {
            "tools": {
                "reason": "Write tools and approvals are not offered yet.",
                "decision": "https://github.com/qiick-io/app-ui/issues/394",
                "review_by": "2027-03-01"
            }
        }
    }
}
```

`check-drift.mjs` checks the manifest (groups, order, labels, icons), verifies that the layout uses it with the installed shared nav, and checks that the key page or its split files use the installed shared form, secret dialog, columns and revoke dialog. Declare a temporary departure under `settingsUi.divergences` using `settings-navigation`, `api-keys-flow`, `api-key-rotation` or `api-key-scope-model`. Each entry needs `reason`, `decision` and `review_by`. An expired review date fails CI. Divergences that place API keys outside Account, or Jobs / System under Access, are void and fail the check. File-level registry overrides still belong in `app-ui.overrides.json`.

Product tests verify that authorized settings links resolve, Security offers TOTP, revoked API keys stay listed (including after an Active filter), closed first-run setup never returns a generic 403, and the issuing endpoint enforces expiry.

See the [rollout by product](settings-adoption.md).

## Product field exceptions

Document intentional departures from the shared field shape here (catalogue class **(b)**). Fix drift in the product when the difference is accidental.

### Account → Security and Sessions

Account → Security and Sessions require [recent identity confirmation](sensitive-actions.md) to open. Check the live method, action and five-minute freshness on each protected route, including Fortify 2FA enrollment, confirmation and recovery-code reads, passkey management, and session revocation. When a tab expires, keep its draft and prompt before the next submission. Actions requiring a single-use proof always prompt. Preserve the dedicated post-password-reset session recovery flow with its own single-use authorization.

### Account → Profile

Shared baseline fields: required `first_name` and `email`, nullable `last_name`, optional `username`, required `locale` and `timezone` on the profile FormRequest. Product-only slots (weekly digest, alert subscriptions, notification sounds) stay in the product.

The separate `PATCH settings/locale` user-menu shortcut may remain as a convenience; the profile form is the canonical place for locale and timezone.

### Instance → General

Canonical payload key for the install display name is `app_name`. Products that previously stored or accepted `name` keep accepting `name` as a legacy alias and dual-write or migrate without dropping data.

`activity_retention_days` belongs on IdP products (Signaculum, Instituta) that retain audit activity on the General page. Consumer apps such as Externa omit it on General; that absence is intentional, not drift.

### Instance → Authentication & Security

Shared block: `password_policy` enum, `login_max_attempts`, `two_factor_required`, and the OIDC client fields (`oidc_enabled`, issuer, client id/secret, button label, JIT, auto-link, oidc-only) on consumer apps that accept SSO.

Externa may keep self-registration fields (`registration_enabled`, `email_verification_required`, `allowed_domains`, `default_user_role`) as a named product exception. Signaculum may keep email-code login and discrete password flags until it adopts the shared enum.

### Instance → Appearance assets

Products may accept branding assets either as multipart uploads (`project_logo`, `project_logo_dark`, `public_favicon`) or as media library file ids (`project_logo_id`, …). Externa uses the media file-id adapter because it already stores logos in its files subsystem; that adapter is an accepted exception. The required set (logo, dark logo, favicon) and theme tokens stay the same. New logo uploads and new media-library selections are raster only: PNG, JPEG and WebP. A new favicon may also be ICO. Since 2026-12-06 new SVG branding is rejected for both adapters, because a regex SVG sanitiser can be bypassed. The product default logo in the UI may still be an SVG.

### Instance → Mail

Until the fleet ships a shared writable SMTP form (encrypted storage, test email, app-ui component), products may keep the empty-state page that shows the configured mailer and from address from the environment. Do not invent a one-off SMTP editor in a single product.

Transactional mail is plain, product-branded header + one primary CTA button + text fallback; sentence case; same locales as the UI; no marketing footers in security mail (reset, invite, 2FA). Prefer Laravel Markdown mail components shared per product until a registry item exists.

The header logo is an `<img>` whose `src` is a public absolute `https://` PNG or JPEG. Mail clients fetch that URL with no cookies, so the file must be reachable without signing in. Root the URL in the configured public HTTPS origin even when the current request or a file URL base is HTTP. Ship a default product PNG under `public/` and use it when no usable logo is stored, including after a settings or database reset, when a media record outlives the file, or when the stored logo is WebP or SVG. An uploaded PNG or JPEG may replace the default when the file is still present and public. Keep the uploaded aspect ratio within the header size limit: set height and width to auto, cap the height, and do not force a square. Set `alt` to the product or project name. The default PNG must stay readable on light and dark message backgrounds. Do not convert logos at mail time, and do not use SVG, WebP, a relative path, a `data:` URI, or an HTTP URL.
