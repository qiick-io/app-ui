# Settings and API key adoption

Use the [one settings map](settings.md) and [API key composition](api-keys.md). The paths below are relative to each product's `resources/js`.

## All four products

1. Install `settings-navigation`, `api-key-form`, `api-key-scope-picker`, `api-key-secret-dialog`, `api-key-list-row`, `api-key-scopes` and `date-picker` from the app-ui version that includes the map. Add all seven items to `requiredItems` and merge the new `apiKeys.*` and `datePicker.*` messages in every locale.
2. Place the manifest beside `layouts/settings/layout.tsx`, use `SettingsNavigation` with `settingsNavigationIcons`, and keep existing route names, URLs and permission gates. Localize the nav and use **Settings** with **Manage your account and settings.** Make the content title and breadcrumb match each nav label. Keep **Report a Bug** as the final nav link. Labels must be unique (AI uses **Models**, not a second General).
3. Follow the map exactly: **Account** (Profile → Security → Sessions → Connected apps → API keys) → **Instance** (General → Localization → Authentication & Security → Mail → Appearance → Sidebar → Performance → Integrations) → **Access** (Roles → Permissions) → **System** (Jobs → System) → **AI** (Models → Tools, when the product has AI) → optional product domain → Report a Bug. Ship every standard page; use the shared empty state when a feature is not ready. Only **AI → Tools** may use `settingsUi.absentPages`.
4. Move **all** API keys to **Account → API keys**. Admins see organisation or agent keys through a filter on the same page. Use the shared form, secret dialog and list row; put product fields in the form slot. Previous Brain / Access / Admin / Organisations key homes are void.
5. Put Jobs and System under **System**, not Access. Put SMTP, sender and test email on **Instance → Mail**. Put webhooks and the MCP server switch on **Instance → Integrations**. Put admin OAuth / MCP client registries as a tab on **Account → Connected apps**.
6. Run registry drift and product browser tests for light and dark modes. Verify authorized links resolve, Security offers TOTP, revoked keys stay listed after revoke, closed `/setup` never returns a generic 403, and the key form defaults to 90 days with required expiry within 365 days.

## Instituta

- **Account:** Profile → Security → Sessions → Connected apps → **API keys** (move keys off Brain; admin filter for organisation and agent keys).
- **Instance:** General → Localization → Authentication & Security → Mail → Appearance → Sidebar → Performance → Integrations (move Appearance off Account; ship Mail, Sidebar, Performance and Integrations even if empty at first).
- **Access:** Roles → Permissions. **System:** Jobs → System.
- **AI:** Models → Tools (Instituta has AI features).
- **Brain** domain group: **Repositories** only.
- Keep `pages/settings/api-keys.tsx` and list any split dialog under `settingsUi.apiKeys`. Use `ApiKeyForm` with Brain fields in the slot. Wire rotation when supported and record `api-key-rotation` until then.

## Signaculum

- **Account:** Profile → Security → Sessions → Connected apps → **API keys** (move keys off Admin / Organisations). Admin OAuth clients, if any, are a Connected apps tab.
- **Instance:** General → Localization → Authentication & Security → Mail → Appearance → Sidebar → Performance → Integrations (SMTP, sender and test email on Mail; email templates are a tab on Mail when the product has them; webhooks content on Integrations).
- **Access** and **System** with every standard page. Document **Tools** as absent only if the product has no tools UI.
- Use required date-only expiry with the fleet default and maximum. Record `api-key-rotation` until rotation is supported.

## Externa

- Rename **Project** to **Instance**. Order Instance links per the map, including Mail, Sidebar, Performance and Integrations; move Content / Files & Media / API into a **CMS** domain group (product-specific only).
- **Account:** Profile → Security → Sessions → Connected apps → API keys. Move Connected apps from Access; MCP OAuth clients become a Connected apps admin tab.
- **Access:** Roles → Permissions. **System:** Jobs → System. **AI:** Models → Tools.
- Move the API key screen to `pages/settings/api-keys.tsx` with `apiKeyLocation: "account"`.

## Excubia

- Rename **Project** to **Instance** and order Instance links per the map (include Mail). Rename **Browser sessions** to **Sessions**. Rename AI **General** to **Models**; keep Tools under AI.
- **Account:** Profile → Security → Sessions → Connected apps → API keys.
- **Access:** Roles → Permissions only. Move Jobs and System into the **System** group.
- Refresh the existing `api-key-*` items. After revoke, keep the row visible with status Revoked; do not leave an Active-only filter that hides it without a cue.
