# Settings page

**Registry:** `settings-navigation`, `settings-form-actions`, `field`, `input`, `textarea`, `switch`, `select`, `sidebar`, `separator`.

**Reference:** Excubia's `resources/js/layouts/settings/layout.tsx` and `resources/js/hooks/use-settings-nav-groups.ts` for the responsive layout and permission-gated links. The [playground](../playground/src/screens/settings.tsx) shows the shared navigation wired into that layout.

## Heading and layout

- Put **Settings** above the nav and content, with the localized description **Manage your account and settings.** Use the current page label for the content heading, followed by a short description of what the page controls. Use the same label in the nav and breadcrumbs.
- Below the heading, put the secondary nav (`lg:w-48`) on the left and the content pane (`max-w-xl`, `md:max-w-2xl`, or up to 4xl for wide pages) on the right. On small screens, stack the nav above a separator and then the content.
- At `lg`, the content pane scrolls and its sticky form actions pin to the bottom of the pane. On small screens the nav and content scroll as one column so a tall menu leaves room to reach every field.

## Navigation

| Group              | Pages in order                                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------------- |
| **Account**        | Profile, Security, Sessions, Connected apps, API keys                                                           |
| **Instance**       | General, Localization, Authentication & Security, Appearance, Sidebar, Performance, Integrations, product pages |
| **Access**         | Roles, Permissions, Jobs, System, API keys, Connected apps, product pages                                       |
| **AI**             | Product AI pages in product order                                                                               |
| **Product domain** | At most one group, named for the domain. For example, **Brain** contains Repositories, then API keys.           |

**Instance** is the label for install-wide settings in every product. **Appearance** comes immediately after **Authentication & Security**. Use **Sessions** where there is session management, and **Connected apps** where the product exposes OAuth or MCP grants. Put Connected apps in Account or Access according to who manages the grants.

Include Account (Profile and Security) and Instance (General, Localization, Authentication & Security, and Appearance) in the manifest. Include the other pages where the product has those features. Apply authorization at render time and omit groups that have no visible links. Add product pages at the end of their group. Put all AI settings in AI. Finish the settings menu with **Report a Bug**, after any domain group.

Use **API keys** in sentence case. Give the screen one home based on ownership. Personal keys go under **Account**, instance-wide keys under **Access** or a dedicated **Admin** area, and organisation or agent keys under their product domain. A page in Admin has no duplicate link in settings. The [API key screen](api-keys.md) uses the same components in every home.

## Form sections

Use `Heading variant="small"` for a title and description, followed by a `FieldGroup className="gap-6"` of `Field`s with their labels, controls, descriptions and errors. Use the shared `Switch` at its default size for booleans. Place `SettingsFormActions` at the end of the form, with a top border, translucent background and **Save** aligned right. The **Saved** status appears to its left.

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

Set `apiKeyLocation` to `account`, `access`, `domain` or `admin` when the product has API keys. The drift job discovers the standard settings layout and `pages/settings/api-keys.tsx` / `pages/admin/api-keys/index.tsx` (either area supports both file styles) under the app's `@/` root. Add the following to `qiick-standards.json` only for a different layout path or when the API key page splits its flow across files. The first entry in `apiKeys` is the route page. List each file containing part of the shared composition and any intermediate components that import it.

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

`check-drift.mjs` checks the manifest, verifies that the layout uses it with the installed shared nav, and checks that the key page or its split files use the installed shared form, secret dialog, columns and revoke dialog. Declare a departure from those checks under `settingsUi.divergences` in `qiick-standards.json` using `settings-navigation` or `api-keys-flow`. Each entry must have a concrete `reason`, a traceable `decision` and a calendar date in `review_by` (`YYYY-MM-DD`). An expired review date fails CI. Remove the exception when the check passes. File-level registry overrides still belong in `app-ui.overrides.json`.

See the [rollout by product](settings-adoption.md).
