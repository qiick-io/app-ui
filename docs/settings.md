# Settings page

**Registry:** `settings-navigation`, `settings-form-actions`, `field`, `input`, `textarea`, `switch`, `select`, `sidebar`, `separator`.

**Starter:** the [settings layout](../standards/templates/product/resources/js/layouts/settings/product-layout.tsx), [navigation manifest](../standards/templates/product/resources/js/layouts/settings/settings-navigation.json) and [playground](../playground/src/screens/settings.tsx) show the shared navigation wired into the responsive layout.

## Heading and layout

- Put **Settings** above the nav and content, with the localized description **Manage your account and settings.** Use the current page label for the content heading, followed by a short description of what the page controls. Use the same label in the nav and breadcrumbs.
- Below the heading, put the secondary nav (`lg:w-48`) on the left and the content pane (`max-w-xl`, `md:max-w-2xl`, or up to 4xl for wide pages) on the right. On small screens, stack the nav above a separator and then the content.
- At `lg`, the content pane scrolls and its sticky form actions pin to the bottom of the pane. On small screens the nav and content scroll as one column so a tall menu leaves room to reach every field.

## Navigation

| Group              | Pages in order                                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------------- |
| **Account**        | Profile, Security, Sessions, Connected apps, API keys                                                           |
| **Instance**       | General, Localization, Authentication & Security, Appearance, Sidebar, Performance, Integrations, product pages |
| **Access**         | Roles, Permissions, Jobs, System, API keys, MCP, product pages                                                  |
| **AI**             | Product AI pages in product order                                                                               |
| **Product domain** | At most one group, named for the domain. For example, **Brain** contains Repositories, then API keys.           |

**Instance** is the label for install-wide settings in every product. Put the install theme, colours and logo under **Instance → Appearance**, immediately after **Authentication & Security**. Put the signed-in user's theme preference inside **Account → Profile**.

Put **Sessions** and **Connected apps** under **Account** wherever the product exposes session management or OAuth or MCP grants. Every product's **Account → Security** page offers authenticator-app two-factor authentication (TOTP). Use the enrollment and recovery flows in [auth.md](auth.md).

Include Account (Profile and Security) and Instance (General, Localization, Authentication & Security, and Appearance) in the manifest. Include the other pages where the product has those features. Apply authorization at render time and omit groups that have no visible links. Fix broken settings routes, links and permission wiring so the intended audience can reach each destination. Reserve visibility rules for product capabilities and actual access. Add product pages at the end of their group. Put assistant and provider settings in AI. Finish the settings menu with **Report a Bug**, after any domain group.

Use **API keys** in sentence case. Give the screen one home based on ownership. Personal keys go under **Account**, instance-wide keys under **Access** or a dedicated **Admin** area, and organisation or agent keys under their product group with a documented `api-key-domain-location` divergence. A page in Admin has no duplicate link in settings.

If the product exposes MCP, put **MCP** under **Access**, immediately after **API keys** when instance keys are in Access. Where keys live under Account, Admin or a product group, keep their existing home and link to it from the MCP page. Keep **MCP OAuth clients** with MCP where that feature is present.

Every new API key requires an expiry. The shared form starts at 90 days and caps expiry at 365 days. The issuing endpoint validates that the submitted expiry is in the future and within the same 365-day limit for every client. See the [API key expiry contract](api-keys.md#expiry-policy).

## Form sections

Use `Heading variant="small"` for a title and description, followed by a `FieldGroup className="gap-6"` of `Field`s with their labels, controls, descriptions and errors. Use the shared `Switch` at its default size for booleans. Place `SettingsFormActions` at the end of the form, with a top border, translucent background and **Save** aligned right. The **Saved** status appears to its left.

### Cards and record lists

Use the settings form layout for a singleton configuration, such as a single alert destination. Use a shared `Card` when a section is a distinct settings unit with its own status or action. Put related fields in the same section and save them together.

Use the [list page](list-page.md) with `FilterBar` and `DataTable` when users manage a collection of records with independent create, edit or remove actions. Use the [right drawer](forms.md) for a short record editor. Apply this rule even when the collection has only a few records. Multiple [webhook endpoints](optional/webhooks.md) use the list and drawer. A pattern with its own documented form surface, such as the [API key issuance dialog](api-keys.md), follows that surface.

## MCP access

The [playground](../playground/src/screens/settings.tsx) shows the form at `#/mcp-settings`.

Use a settings form with the shared `Switch` labelled **Enable MCP server** and the standard **Save** actions. Explain that enabling it lets authenticated external clients use the server. Save an instance setting through a policy-protected request requiring `can-manage-mcp`. The loader and endpoint use the same effective boolean, with a default of off. The switch reflects the saved state on reload, and the settings page remains reachable by authorized administrators when the endpoint is off.

Display the endpoint and a link to the key page when MCP is enabled. Keep the scope picker and credential issuance on the key page. Use the `mcp` manifest entry with the localized label and link visibility gated on the administration permission. See the [server and tool authorization rules](ai-backend.md#tools).

## Registry drift

Place `settings-navigation.json` beside `resources/js/layouts/settings/layout.tsx`. See the [complete example](../playground/src/screens/settings-navigation.json). Render that JSON directly with `SettingsNavigation`. Keep Wayfinder routes, icons, active state and access checks in the `links` prop.

```tsx
import { Link } from '@inertiajs/react';
import { SettingsNavigation } from '@/components/settings-navigation';
import navigation from './settings-navigation.json';

<SettingsNavigation
    navigation={navigation}
    links={links}
    linkComponent={Link}
/>;
```

The manifest uses group IDs `account`, `instance`, `access`, `ai`, `domain` in that order. Use the canonical English labels above and kebab-case item IDs, for example `authentication-security`, `api-keys`, `connected-apps`, and `report-a-bug`. Use `ai-general` for a **General** page in the AI group. Keep `footer` separate from `groups`. Supply the bug-report link in `links['report-a-bug']`. The external support link opens in a new tab. Keep the English labels in the manifest, and localize the nav using `settingsNavigation.title`, `settingsNavigation.groups.<id>`, and `settingsNavigation.items.<id>`.

Set `apiKeyLocation` to `account`, `access`, `domain` or `admin` when the product has API keys. For `domain`, add `settingsUi.divergences.api-key-domain-location` with the reason for organisation or agent ownership, the decision and the review date. The drift job discovers the standard settings layout and `pages/settings/api-keys.tsx` / `pages/admin/api-keys/index.tsx` (either area supports both file styles) under the app's `@/` root. Add the following to `qiick-standards.json` only for a different layout path or when the API key page splits its flow across files. The first entry in `apiKeys` is the route page. List each file containing part of the shared composition and any intermediate components that import it.

```json
{
    "settingsUi": {
        "apiKeys": [
            "resources/js/pages/settings/api-keys.tsx",
            "resources/js/components/brain/api-key-create-dialog.tsx"
        ]
    }
}
```

`check-drift.mjs` checks the manifest, verifies that the layout uses it with the installed shared nav, and checks that the key page or its split files use the installed shared form, secret dialog, columns and revoke dialog. Declare a departure from those checks under `settingsUi.divergences` in `qiick-standards.json` using `settings-navigation` or `api-keys-flow`. Each entry must have a concrete `reason`, a traceable `decision` and a calendar date in `review_by` (`YYYY-MM-DD`). An expired review date fails CI. Remove the exception when the check passes. File-level registry overrides still belong in `app-ui.overrides.json`. Product tests verify that authorized settings links resolve, Security offers TOTP enrollment and login challenges, and the issuing endpoint enforces expiry.

See the [rollout by product](settings-adoption.md).
