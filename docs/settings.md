# Settings page

**Registry:** `settings-navigation`, `settings-form-actions`, `field`, `input`, `textarea`, `switch`, `select`, `sidebar`, `separator`, `unsaved-changes-guard`.

**Starter:** the [settings layout](../standards/templates/product/resources/js/layouts/settings/product-layout.tsx), [navigation manifest](../standards/templates/product/resources/js/layouts/settings/settings-navigation.json) and [playground](../playground/src/screens/settings.tsx) show the shared navigation wired into the responsive layout.

## Heading and layout

- Put **Settings** above the nav and content, with the localized description **Manage your account and settings.** Use the current page label for the content heading, followed by a short description of what the page controls. Use the same label in the nav and breadcrumbs.
- Below the heading, put the secondary nav (`lg:w-48`) on the left and the content pane (`max-w-xl`, `md:max-w-2xl`, or up to 4xl for wide pages) on the right. On small screens, stack the nav above a separator and then the content.
- At `lg`, the content pane scrolls and its sticky form actions pin to the bottom of the pane. On small screens the nav and content scroll as one column so a tall menu leaves room to reach every field.

## Navigation

Every qiick product uses **one** settings map: the same groups, items, order, English labels and Lucide icons. Product-specific pages sit only in the optional product group.

| Group              | Pages in order (Lucide icon)                                                                                                                                                           |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Account**        | Profile (`User`) · Security (`Shield`) · Sessions (`History`) · Connected apps (`AppWindow`) · API keys (`KeyRound`)                                                                   |
| **Instance**       | General (`Info`) · Localization (`Globe`) · Authentication & Security (`LockKeyhole`) · Appearance (`Palette`) · Sidebar (`PanelLeft`) · Performance (`Gauge`) · Integrations (`Plug`) |
| **Access**         | Roles (`Users`) · Permissions (`ShieldCheck`)                                                                                                                                          |
| **System**         | Jobs (`ListTodo`) · System (`Server`)                                                                                                                                                  |
| | **AI**             | Models (`Bot`) — required in every product that has AI features                                                                                                                       |
| **Product domain** | At most one group, named for the domain, holding **only** truly product-specific pages (Instituta: **Brain** → Repositories). Nothing generic belongs here.                            |

Finish the menu with **Report a Bug** (`Bug`) in the footer.

**Instance** is the install-wide settings label in every product. Put the install theme, colours and logo under **Instance → Appearance**. Put the signed-in user's theme preference inside **Account → Profile**.

**Connected apps** are apps that have access to the signed-in account (OAuth / MCP personal grants). **Integrations** are outgoing connections from the install (webhooks, Slack, the MCP server switch and MCP OAuth clients). They stay separate pages with different icons. Do not add a standalone **MCP** or **Webhooks** nav item; host that content on **Integrations**.

**API keys** live only under **Account → API keys**, in sentence case. Every key type (personal, organisation, agent, instance) uses the same page, the shared `ApiKeyForm` / `SecretOnceDialog` / list row, and an admin filter for organisation or agent keys when the signed-in user may see them. Product-specific key fields go in the form `children` slot. Previous placements under Brain, Access, Admin or Organisations are void.

Every product's **Account → Security** page offers authenticator-app two-factor authentication (TOTP). Use the enrollment and recovery flows in [auth.md](auth.md). Put **Sessions** under Account wherever the product exposes browser session management.

### Absent pages

A missing standard page is a **gap**, not a design choice. Keep the group order even when some items are not built yet. Document each missing standard page under `settingsUi.absentPages` in `qiick-standards.json` with `reason`, `decision` and `review_by` (`YYYY-MM-DD`). The drift check fails when a standard page is neither in the manifest nor documented, when an absent entry is stale (the page is present), or when a voided placement returns (API keys outside Account, Jobs or System under Access).

Always ship Account (Profile, Security) and Instance (General, Localization, Authentication & Security, Appearance) in the manifest. Apply authorization at render time and omit groups that have no visible links for the signed-in user. Fix broken routes and permission wiring so the intended audience can reach each destination. Products with AI include **AI → General** (`ai-general`). Finish with **Report a Bug**.

Every new API key requires an expiry. The shared form starts at 90 days and caps expiry at 365 days. See the [API key expiry contract](api-keys.md#expiry-policy).

## Form sections

Use `Heading variant="small"` for a title and description, followed by a `FieldGroup className="gap-6"` of `Field`s with their labels, controls, descriptions and errors. Use the shared `Switch` at its default size for booleans. Place `SettingsFormActions` at the end of the form, with a top border, translucent background and **Save** aligned right. The **Saved** status appears to its left. Wrap multi-section settings editors with the [unsaved-changes guard](forms.md#unsaved-changes); the sticky Save bar alone does not replace it when the form has many fields or tabs.

### Cards and record lists

Use the settings form layout for a singleton configuration, such as a single alert destination. Use a shared `Card` when a section is a distinct settings unit with its own status or action. Put related fields in the same section and save them together.

Use the [list page](list-page.md) with `FilterBar` and `DataTable` when users manage a collection of records with independent create, edit or remove actions. Use the [right drawer](forms.md) for a short record editor. Apply this rule even when the collection has only a few records. Multiple [webhook endpoints](optional/webhooks.md) use the list and drawer on the Integrations page. A pattern with its own documented form surface, such as the [API key issuance dialog](api-keys.md), follows that surface.

## Integrations and MCP

The [playground](../playground/src/screens/settings.tsx) shows the MCP switch at `#/mcp-settings` as content that belongs on **Instance → Integrations**.

Use a settings form with the shared `Switch` labelled **Enable MCP server** and the standard **Save** actions. Explain that enabling it lets authenticated external clients use the server. Save an instance setting through a policy-protected request requiring `can-manage-mcp`. The loader and endpoint use the same effective boolean, with a default of off. The switch reflects the saved state on reload, and Integrations remains reachable by authorized administrators when the endpoint is off.

Display the endpoint and a link to **Account → API keys** when MCP is enabled. Keep the scope picker and credential issuance on the key page. See the [server and tool authorization rules](ai-backend.md#tools).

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

The manifest uses group IDs `account`, `instance`, `access`, `system`, `ai`, `domain` in that order. Use the canonical English labels above, the Lucide icon names in each item's `icon` field, and kebab-case item IDs (`authentication-security`, `api-keys`, `connected-apps`, `report-a-bug`). Use `ai-general` for **AI → General**. Keep `footer` separate from `groups`. Supply the bug-report link in `links['report-a-bug']`. The external support link opens in a new tab. Keep the English labels in the manifest, and localize the nav using `settingsNavigation.title`, `settingsNavigation.groups.<id>`, and `settingsNavigation.items.<id>`.

Set `apiKeyLocation` to `account` when the product has API keys. The drift job discovers the standard settings layout and `pages/settings/api-keys.tsx` under the app's `@/` root. Add the following to `qiick-standards.json` only for a different layout path or when the API key page splits its flow across files. The first entry in `apiKeys` is the route page.

```json
{
    "settingsUi": {
        "apiKeys": [
            "resources/js/pages/settings/api-keys.tsx",
            "resources/js/components/brain/api-key-create-dialog.tsx"
        ],
        "absentPages": {
            "sidebar": {
                "reason": "Sidebar module order is not offered yet.",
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
