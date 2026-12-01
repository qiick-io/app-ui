# Command palette and global search

In an app with many records, people know what they want by name: a project, a user, a setting. The command palette reaches any of them, and any action, from anywhere, without clicking through lists.

**Use when:** users jump between many entities (projects, users, records), or the app has more pages than the sidebar shows comfortably.
**Skip when:** the app has a handful of pages and short lists.

**Registry:** `command-palette` (`CommandPalette`, `CommandPaletteTrigger`, and `lib/command-palette-search.ts` with `navigationCommandPaletteItems` and `rankCommandPaletteMatch`), on `command` and `keyboard-shortcuts`. **Playground:** the `command-palette` section of the catalogue.
**Seen in:** excubia-app (from v1.0.0).

## Rules

- Mount `CommandPalette` once in the authenticated layout, inside `ShortcutsProvider` (see [keyboard-shortcuts.md](keyboard-shortcuts.md)). It registers ⌘K / Ctrl+K itself. ⌘K is reserved for it in every qiick app.
- `CommandPaletteTrigger` is a search **icon** in `AppSidebarHeader`'s `leading` slot, right after the sidebar toggle, at every width. Its tooltip names it and shows ⌘K / Ctrl+K. It takes one icon's width, so the header's right side stays free for the page's actions; ⌘K is the main way in.
- Groups, in this order:
    1. **Recent** pages, kept by the palette, shown only before typing;
    2. **Pages**: every page and sub-page the user can open, generated from the app's menus (below);
    3. **records** from the server, one group per type (Projects, Users, …);
    4. **Actions**, such as "Pin project" or "Assigned to me".
       Pages and actions are `groups`, filtered locally. Records come from `search`. While the person types, cmdk orders the groups by their best match.

## Provider contract

The palette has two providers, and neither is a hand-written list of what the app contains.

### Pages: generated from the navigation registry

- `navigationCommandPaletteItems(entries)` (`lib/command-palette-search.ts`) turns menu entries into palette results. An entry is `{ title, href?, icon?, keywords?, items? }`; `SidebarNavItem` already has that shape.
- Pass it **every menu the app renders**, as the menus render them: the sidebar modules, the settings navigation (each tab: profile, security, API keys, appearance, …), the admin navigation, and the sub-pages of each. Build those arrays once (a hook such as `useSettingsNavItems()`) and use the same array in the menu and in the palette. A page added to a menu is then in the palette with no other change, and a page the menu hides for this user (permission, feature switch) is hidden in the palette too.
- Children are flattened with their trail as the description ("Settings › Security"), so pages with the same name stay apart and the parent's name finds them. An entry without `href` only groups its children.
- `keywords` holds aliases people type for a page ("password", "2FA" for Security), translated like the title.
- Record sub-pages that need a record (a project's tabs) are not pages; they come from the server search or the record's own page.

### Records: one server search endpoint

`search(query, signal)` calls one endpoint per app, `GET /search?query=` (named route `search`), session-authenticated like the pages, and maps its answer to groups. The answer is:

```json
{
    "groups": [
        {
            "type": "projects",
            "items": [
                {
                    "id": "project:42",
                    "label": "Billing API",
                    "description": "production",
                    "url": "/projects/billing-api"
                }
            ]
        }
    ]
}
```

- `type` names the group; the app translates it into the heading and picks its icon. `id` is unique across groups (`<type>:<key>`). `url` is relative to the app.
- **Scope by policy, per group and per record.** A group is searched only when the user passes its policy's `viewAny`, and its query starts from the same visibility scope as its index page (`Project::visibleTo($user)`, the records of the projects the user may see). Admin-only records (roles, permissions) follow their admin policy. A palette must never reveal that a record exists to someone who cannot open it.
- **No secrets in results.** A result carries a name, its type or parent, and an email at most: never a token, key, hash, secret, environment value or private note. Pick the columns explicitly (`get(['id', 'name'])`), not a whole model.
- **Limits.** The endpoint is throttled (`throttle:60,1`), validates the query (at least two characters, at most 100), and caps each group (5 to 8 results). The palette sends nothing below two characters.
- **Ranking.** Each group orders a name that starts with the query first, then a word that starts with it, then a match inside a word, then by name; the palette re-ranks with the same rules.
- **Tests** (Pest) prove, for each group: a record of another user or tenant, and a record of a project the user may not see, never appears; a user without the group's `viewAny` gets no group; the throttle and the minimum length hold.
- One endpoint per app, behind an `*Service` that the API, MCP tools or CLI may also call; the controller only validates and returns JSON.

## Matching and ranking

- `rankCommandPaletteMatch` replaces cmdk's default fuzzy score. cmdk's default matched any letters in order across the result's id and keywords, so "se" listed Users (u**se**rs) and Projects (`nav:project`**s** … Proj**e**cts) beside Settings.
- Tiers, best first: the whole name; the start of the name; the start of a word in the name; every typed word starting a word of the name, trail or keywords ("settings api"); then text inside the name, then inside the description or keywords. Matching ignores case and accents.
- A query shorter than three characters matches only the start of a word, and letters out of order never match.

- A result has a `label`, an optional `description` (its type or parent), an optional lucide `icon`, and optional `meta` (a status badge, never colour alone). A link result has `href`; an action has `onSelect`.
- Enter opens a result with the app's `onNavigate` (Inertia `router.visit`). ⌘ / Ctrl+Enter opens a link in a new tab.
- **Recent results never outlive access.** The palette stores only the **ids** of links from `groups` (pages), never a server record, an action, a label or a URL. A stored id shows only while the current `groups` still contain it, with its current label, so a page the user lost, or one only the previous account saw, disappears.
- `recentStorageKey` is per app **and signed-in user**, keyed by a non-sensitive id (`<app>.palette.recent.<public user id>`, never an email). The app removes its `<app>.palette.recent` keys on sign-out and, when another user signs in on the browser, every key that is not theirs.

## Keyboard and accessibility

- cmdk gives the listbox semantics: arrows move, Enter selects, Escape closes, and the active row is announced (`aria-activedescendant`). The dialog has a screen-reader title and description, and traps focus.
- The search field takes its accessible name from cmdk's hidden label. The palette passes its translated search prompt to `CommandDialog` as `inputLabel`, so the name stays available after typing.
- Search status ("Searching…", "Search failed") is a `role="status"` line. A failed search keeps the local results.
- Inside a rich-text editor, ⌘K stays with the editor (insert link). The palette opens from the trigger there.

## i18n

`commandPalette.title`, `description`, `placeholder`, `empty`, `searching`, `searchFailed`, `recent`, `trigger`, `open`. Group headings and results come translated from the app.

## States

- Before two characters: recent results and the matching pages and actions. From two: also "Searching…" as a `role="status"` line while the server answers; a failed search says so and keeps the local results. No result anywhere: the empty message, or "Searching…" while the server is still answering.
- `search` receives an `AbortSignal`. Pass it to `fetch` so a stale request is cancelled while the person types. The palette debounces by 250 ms.
