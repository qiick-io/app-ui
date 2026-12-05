# Settings and API key adoption

Use the [settings skeleton](settings.md) and [API key composition](api-keys.md). The paths below are relative to each product's `resources/js`.

## All four products

1. Install `settings-navigation`, `api-key-form`, `api-key-scope-picker`, `api-key-secret-dialog`, `api-key-list-row`, `api-key-scopes` and `date-picker` from the app-ui version that includes the pattern. The form pulls in `date-picker` as a dependency. Add all seven items to `requiredItems` and merge the new `apiKeys.*` and `datePicker.*` messages in every locale.
2. Place the manifest beside `layouts/settings/layout.tsx`, use the shared renderer and keep existing route names, URLs and permission gates. Localize the nav and use **Settings** with **Manage your account and settings.** Make the content title and breadcrumb match each nav label. Keep **Report a Bug** as the final nav link.
3. Use **API keys** for the page and nav label, **Create API key** for the header, empty state and dialog submit actions, and the shared revoke confirmation. Use `PageEmptyState` for zero rows. After issue or rotation, show the plaintext only in `ApiKeySecretDialog` using one-time flash outside browser history. Clear local secret state on acknowledgement. Use the shared columns and keep revoked rows, excluding secrets from table data and audit events.
4. Run registry drift and product browser tests for light and dark modes. Verify authorized links resolve, Security offers TOTP, and the key form defaults to 90 days. Verify the issuing endpoint requires expiry and enforces the 365-day maximum. Exercise the localized expiry, scoped permissions, one-time secret and revoke. If an adoption requires a staged backend change, record the affected policy in `qiick-standards.json` under `settingsUi.divergences` with the reason, decision and review date.

## Instituta

- **Account:** Profile → Security → Sessions → Connected apps. Move Appearance to **Instance**, after General → Localization → Authentication & Security. Update **Authentication & security** wherever it names this page.
- Move **Brain** after **Access** (Roles → Permissions). Keep Brain's Repositories → API keys together and set `apiKeyLocation: "domain"`. Record `settingsUi.divergences.api-key-domain-location` for Brain organisation and agent keys. Replace nav groups in `hooks/use-settings-nav-groups.ts` with link metadata for the manifest.
- Keep `pages/settings/api-keys.tsx` and the create dialog in `components/brain/api-key-create-dialog.tsx`. List both under `settingsUi.apiKeys`. Use `ApiKeyForm` in the dialog, the shared role selector for the grantable Brain role, and required date-only expiry. Hide IP and rate fields until the endpoint supports them. Put Key for, Agent name, Widest visibility, Areas and Folder in the slot.
- Map **Can propose changes** to a grantable `brain:write` level and read access to `brain:read` only when that mapping preserves the current perimeter. Keep the principal, area, folder, and visibility limits in server authorization. Record `api-key-scope-model` while the server still uses the legacy write flag. Replace the inline secret and custom list/revoke UI. Keep Principal and Role as additional columns. Wire rotation when supported and record `api-key-rotation` until then.

## Signaculum

- **Account:** Profile → Security → Sessions → Connected apps. **Instance:** General → Localization → Authentication & Security → Appearance → Email templates → Webhooks. Omit Access, AI and domain groups where there are no settings pages for them.
- Keep **Admin → API keys** in `pages/admin/api-keys/index.tsx` and set `apiKeyLocation: "admin"`. Use the Organisation selector in the form slot and omit the role selector. Use required date-only expiry with the fleet default and maximum. Hide IP and rate controls if unsupported.
- Replace scope checkboxes with the shared picker for the grantable Admin REST resources. Retain the single selected level per resource and validate write-implies-read semantics on the server before migrating existing grants. Use the dialog in place of the inline secret strip, and adapt list data to supply revoked and expiry timestamps. Record `api-key-rotation` until rotation is supported.

## Externa

- Rename **Project** to **Instance**. Order its links General → Localization → Authentication & Security → Appearance → Sidebar → Performance → Integrations → Content → Files & Media → API. Keep Profile → Security under Account, followed by any Sessions and Connected apps pages. Move Connected apps there from Access.
- **Access:** Roles → Permissions → Jobs → API keys → MCP OAuth clients. Set `apiKeyLocation: "access"` and fix **API Keys** casing in navigation, headings and breadcrumbs. Keep Write tools and Tool approvals under **AI**.
- Move the screen from `pages/admin/api-keys/index.tsx` to `pages/settings/api-keys.tsx` and update its Inertia render target. Use the shared role selector and put Owner and the collection allowlist in the slot. Use required expiry and keep IP allowlist and rate limit. Map the existing read-only and file access controls to grantable collection and file read/write scopes without expanding owner access. Keep the old payload translation at the boundary during rollout and record `api-key-scope-model` while the mapping depends on legacy fields.
- Replace the inline issuance banner, list columns and revoke confirmation. Add Role, Owner and imported-key status as product columns. Preserve the service-principal repair action and policy. Show a replacement API key through the shared one-time secret dialog. Wire rotation when supported and record `api-key-rotation` until then.

## Excubia

- Rename **Project** to **Instance** and order General → Localization → Authentication & Security → Appearance → Sidebar → Performance → Integrations. Rename **Browser sessions** to **Sessions** in navigation, headings and breadcrumbs.
- Keep Account's Profile → Security → Sessions → API keys, with `apiKeyLocation: "account"`. Keep Roles → Permissions → Jobs → System under **Access**, and General under **AI**. Replace groups in `hooks/use-settings-nav-groups.ts` with link metadata for the manifest.
- Refresh the existing `api-key-*` registry items used in `pages/settings/api-keys.tsx`. Keep the role implicit, the grantable `mcp` resource, required expiry, IP allowlist and rate limit. Keep the current browser-zone interpretation for expiry if retaining the offset conversion, or resolve the user's configured zone consistently across the picker and request.
- Keep the existing filters, one-time secret, rotation grace and revocation. Verify that only grantable keys can be rotated and that clearing expiry blocks submission.
