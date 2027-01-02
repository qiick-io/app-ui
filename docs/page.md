# Page

Every admin page renders inside the shell as `AppLayout` → `PageLayout`.

**Registry:** `page-layout`, `page-header`, `header-icon-button`, `tabs`, `toggle-group`, `info-hint`.

**App-ui examples:** the [page layout demo](../playground/src/demos/page-layout.tsx) shows the scaffold and the [demo shell](../playground/src/screens/demo-shell.tsx) shows its place in the app layout.

## Loading

Use the built-in [Inertia route progress](https://inertiajs.com/docs/v3/advanced/progress-indicators) for navigations. Install `@qiick/route-progress` and pass `progress: routeProgress` to `createInertiaApp`. Keep the progress setting on for the authenticated shell and guest pages. On deferred content render a placeholder matching the body layout until the data arrives. Use [table skeletons](list-page.md#table-loading) in lists.

## Structure

```
AppLayout breadcrumbs headerActions
└─ PageLayout description? subheader? filters? filtersRight? footer? scrollContent?
   ├─ PageHeader: description, subheader, filter row (filters left, filtersRight right; below sm it wraps: search on its own row, then the rest)
   ├─ body (children)
   └─ footer (centred)
```

- With `scrollContent`, the body becomes a keyboard-focusable region named by `a11y.scrollableContent` when it overflows.
- `PageLayout` is `p-4 gap-4`, flat: no card around the page. Lists sit on the panel in a `TablePanel` (no box inside a box).
- `scrollContent` makes the body the scroll container. Use it for panes that must scroll inside the panel (dashboard, files grid, long forms); lists use `TablePanel`, which scrolls itself with a sticky table head.
- Filter row: search and filters on the left (`filters`), view/sort/segmented controls on the right (`filtersRight`). In selection mode pass `filtersRight={null}`.

## Page text

The breadcrumb, the view tab, the card titles, the column headers and the empty states say what a page shows. Nothing else does.

- **No intro paragraph** under the header, a tab or a card title ("The alerts of this project: what was sent…", "Packages with known advisories, abandoned or stale…"). `PageLayout`'s `description` is for a short status the page cannot show otherwise ("3 jobs pending"), not for an explanation.
- **An explanation that is really needed** (a definition, a rule the numbers follow) sits behind an `InfoHint` next to the card or section title: an info icon (`Button variant="ghost" size="icon-sm"`, `aria-label` "About <title>") that opens a short popover. A longer guide is a link to the docs.
- **Data, not prose.** A subtitle that carries a number or a scope ("8 of 22 open problems", "Last hour, updated every minute") stays; a sentence that restates the title, lists the columns or describes the sort order goes.
- Empty states explain themselves (`PageEmptyState`: a title and one line, plus an action or a docs link when there is one) and replace the intro text that used to say what would appear.

Source: Excubia `pages/fleet/index.tsx` (the readiness definition behind the Projects card's info icon), `components/reports/alerts-view.tsx`.

## Links vs buttons

Use a **link** for navigation (including `Button asChild` + `Link` styling); use a **button** for actions that change server state on this page. External or docs URLs use `@qiick/external-link`: new tab, `rel="noopener noreferrer"`, a localized accessible name that always discloses the new tab (string or React-node children), and the `ArrowUpRight` affordance. `scripts/check-external-links.mjs` checks each element in `registry/src` (app-ui only unless you pass another path).

## Header actions

- The last breadcrumb is the page title. Link each navigable ancestor, including the parent list on nested pages.
- Give each level of the hierarchy its own breadcrumb, from the section to the current page: **Clients > Acme > Products**. Put one name in each breadcrumb and never join a parent with the page (“Products — Acme”). A record's breadcrumb links to its page, or to its child list when it has no page of its own. The browser tab title can name both.
- Keep the page's scope switcher in the header where the page uses one. Use `AppLayout`'s `headerActions` for one **right-aligned primary action**, such as "New user", with the default button variant and a lucide icon before the label.
- Other page-level actions sit in `headerActions` to the **left of the primary**, never on a row of their own in the body. Page-level actions act on the whole page or its scope (create, import, export, refresh, load, confirm or cancel a reviewed set). Form submit controls (the settings Save bar, drawer and dialog footers) and actions on part of the page (row, bulk, section and canvas controls) stay with what they act on. Status about an action (totals, “loading N of M”, “loaded at”) lives inside its button (`@qiick/progressive-load-button`), never as extra lines. Where each archetype puts actions, status and progress: [page archetypes](page-archetypes.md).
- Put navigation in the breadcrumb, sidebar, tabs or list rows. Leave navigation shortcuts and “Back to …” buttons out of the header. A page without a primary action leaves that slot empty.
- Secondary header actions use `outline`, as in Externa, the reference for crowded headers: an outline text button, or `HeaderIconButton` with `variant="outline"`, a tooltip, an accessible name and visible focus for icon-only ones. Filter-row icon buttons also use `outline`. `ghost` stays for inline and toolbar actions inside the content, such as table row icons and `InfoHint`. This supersedes the ghost header icons of [ADR 0021](adr/0021-align-admin-ui-interactions.md) (decision of 2 January 2027).
- When the primary operation offers several outcomes, put its default outcome on the main button and the alternatives in an adjacent chevron menu. Give the chevron an accessible name that identifies the operation, such as “Upload options”. The pair is one primary action.

## Tabs or segmented control?

Ask one question: **does the choice change the content of the page, or only which rows it shows?**

- It changes the content (other sections, other components): these are **views**, shown as tabs under the header, each with its own URL. See [Views](#views-tabs-under-the-header).
- It shows the same list or chart with other data: this is a **filter**. Use the [Filters menu](list-page.md#filter-bar) on list pages and [segmented filters](#segmented-filters) on surfaces that use them.

Tabs cost one row of height. That is accepted for views, so nobody has to choose a layout. A page with a single view has no tabs.

| Page                                           | Choice                           | Control                                       |
| ---------------------------------------------- | -------------------------------- | --------------------------------------------- |
| Excubia project: Overview, Findings, Runtime … | Views                            | Tabs under the header                         |
| Dashboard: Overview / Health (externa-core)    | Views                            | Tabs under the header                         |
| Users: active / trash                          | Filter (same list)               | [Boolean in Filters](list-page.md#filter-bar) |
| Chat: Collections / Users (externa-core)       | Filter (same chat list)          | Segmented, `filtersRight`                     |
| Dashboard period: 7 / 14 / 30 days             | Filter (same cards, other range) | Segmented, `filtersRight`                     |
| Exceptions: open / resolved / ignored / all    | Filter (same table)              | [Field in Filters](list-page.md#filter-bar)   |

## Views: tabs under the header

Views are navigation, not actions: they never go in `headerActions`. A page with views (the Overview, Findings, Runtime … of one record, or the Overview / Health of a dashboard) uses line tabs **under the header**, above the `PageLayout`. The header keeps only the page actions.

- `Tabs value={view} activationMode="manual"` with `className="overflow-x-auto border-b px-4"`, so the tabs scroll on narrow screens instead of being cut off. Inside, `TabsList variant="line"` with an `aria-label` that names the views.
- One `TabsTrigger asChild aria-controls={undefined}` per view, wrapping the router `Link`, with a lucide icon then the label. The page has no `TabsContent` (each view is its own page), so Radix's `aria-controls` would point at a missing id: axe reports it as critical (`aria-valid-attr-value`).
- **Each view has its own URL** (`/projects/{slug}` for the first view, `/projects/{slug}/{view}` for the others), so back, links and bookmarks work. The server passes the view to the page; the page keeps no view state. Old `?view=` links redirect to the new URLs.
- Links from other pages (dashboard, lists) go straight to the right view's URL.
- Follow [row navigation](list-page.md#row-navigation) for the list that leads into these views. A row can open the first child view when it is the entry point to the record's child lists. Put Edit in the row actions menu.
- The sidebar item stays active on every view: match the section prefix (`/projects/*`).

More than about six views: the optional [grouped view tabs](optional/grouped-tabs.md) pattern groups them, with counts and severity markers.

Source: Excubia `pages/projects/show.tsx` (`ProjectTabs`), `pages/projects/index.tsx` (row link and edit action), `routes/web.php` (`projects.view`).

## Segmented filters

A segmented control filters the data of one view; it does not switch views. Use it on surfaces without a list `FilterBar`, such as chat Collections/Users or a dashboard period. It sits in the filter row's `filtersRight`: `ToggleGroup type="single" variant="outline"`. Segments with an icon show **the icon only**, each a `SegmentedIconItem` (registry `segmented-icon-item`): its name is the tooltip and the `aria-label`, and it passes `isActive` so the selected style survives the tooltip. Segments without a meaningful icon keep their text. List filters, including Active/Trash, go in the [Filters menu](list-page.md#filter-bar).
