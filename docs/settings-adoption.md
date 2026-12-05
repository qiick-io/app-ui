# Settings and API key adoption

Use the [one settings map](settings.md) and [API key composition](api-keys.md). The paths below are relative to each product's `resources/js`.

## All four products

1. Install `settings-navigation`, `api-key-form`, `api-key-scope-picker`, `api-key-secret-dialog`, `api-key-list-row`, `api-key-scopes` and `date-picker` from the app-ui version that includes the map. Add all seven items to `requiredItems` and merge the new `apiKeys.*` and `datePicker.*` messages in every locale.
2. Place the manifest beside `layouts/settings/layout.tsx`, use `SettingsNavigation` with `settingsNavigationIcons`, and keep existing route names, URLs and permission gates. Localize the nav and use **Settings** with **Manage your account and settings.** Make the content title and breadcrumb match each nav label. Keep **Report a Bug** as the final nav link.
3. Follow the map exactly: **Account** (Profile → Security → Sessions → Connected apps → API keys) → **Instance** (General → Localization → Authentication & Security → Appearance → Sidebar → Performance → Integrations) → **Access** (Roles → Permissions) → **System** (Jobs → System) → **AI** (General, when the product has AI) → optional product domain → Report a Bug. Document every missing standard page under `settingsUi.absentPages` with `reason`, `decision` and `review_by`.
4. Move **all** API keys to **Account → API keys**. Admins see organisation or agent keys through a filter on the same page. Use the shared form, secret dialog and list row; put product fields in the form slot. Previous Brain / Access / Admin / Organisations key homes are void.
5. Put Jobs and System under **System**, not Access. Put MCP server and webhook content on **Instance → Integrations**, not as separate nav items. Connected apps stay under Account with the `AppWindow` icon.
6. Run registry drift and product browser tests for light and dark modes. Verify authorized links resolve, Security offers TOTP, revoked keys stay listed after revoke, closed `/setup` never returns a generic 403, and the key form defaults to 90 days with required expiry within 365 days.

## Instituta

- **Account:** Profile → Security → Sessions → Connected apps → **API keys** (move keys off Brain; admin filter for organisation and agent keys).
- **Instance:** General → Localization → Authentication & Security → Appearance (move Appearance off Account). Update **Authentication & security** casing wherever it names this page.
- **Access:** Roles → Permissions only.
- **AI:** General (Instituta has AI features).
- **Brain** domain group: **Repositories** only. Record absent pages for Sidebar, Performance, Integrations, Jobs and System until those screens exist.
- Keep `pages/settings/api-keys.tsx` and list any split dialog under `settingsUi.apiKeys`. Use `ApiKeyForm` with Brain fields in the slot. Wire rotation when supported and record `api-key-rotation` until then.

## Signaculum

- **Account:** Profile → Security → Sessions → Connected apps → **API keys** (move keys off Admin / Organisations).
- **Instance:** General → Localization → Authentication & Security → Appearance → Integrations (Email templates stay product-specific in a domain group if needed; webhooks content on Integrations).
- Omit Access, System or AI only with `absentPages` entries for each missing standard page, or ship the pages.
- Use required date-only expiry with the fleet default and maximum. Record `api-key-rotation` until rotation is supported.

## Externa

- Rename **Project** to **Instance**. Order Instance links per the map; move Content / Files & Media / API into a **CMS** domain group (product-specific only).
- **Account:** Profile → Security → Sessions → Connected apps → API keys. Add Sessions if missing. Move Connected apps from Access.
- **Access:** Roles → Permissions. Move Jobs to **System**. Move MCP OAuth clients onto Integrations.
- Move the API key screen to `pages/settings/api-keys.tsx` with `apiKeyLocation: "account"`.

## Excubia

- Rename **Project** to **Instance** and order Instance links per the map. Rename **Browser sessions** to **Sessions**.
- **Account:** Profile → Security → Sessions → Connected apps → API keys.
- **Access:** Roles → Permissions only. Move Jobs and System into the **System** group.
- **AI:** General. Refresh the existing `api-key-*` items. After revoke, keep the row visible with status Revoked; do not leave an Active-only filter that hides it without a cue.
