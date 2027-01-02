# Page archetypes

Pages differ, so there is no single page layout. Each page belongs to one archetype below. The archetype says where the actions, the scope switcher, status and progress go, and what must never happen. The reference page is the best current example in the fleet for that archetype's header, status and progress. Copy those parts. A reference can still have gaps elsewhere: they are listed under [pages that do not follow their archetype yet](#pages-that-do-not-follow-their-archetype-yet), and those parts are not to be copied.

Building blocks: [page.md](page.md) (`AppLayout` `headerActions`, `PageLayout` `description`, `subheader`, `filters`, `filtersRight`), [list-page.md](list-page.md), [loading-states.md](loading-states.md).

## General rules

These apply to every archetype (maintainer decision of 2 January 2027).

**Scope.** A page-level action acts on the whole page or its whole scope: create, import, export, refresh, load, confirm or cancel the set under review. These rules do not move:

- **Form submit controls.** The sticky `SettingsFormActions` Save bar of settings pages ([settings.md](settings.md)) and the footer actions of drawers and dialogs ([forms.md](forms.md#footer-actions)) stay with their form.
- **Actions on part of the page.** Row actions, bulk actions on the selection (in the filter bar), section actions inside a form or card, and the controls of a canvas (zoom, fit) stay with what they act on.

1. **Page actions in the header.** Page-level actions go in the page header actions (`headerActions`). Secondary actions sit to the left of the one primary action, which is last on the right, and use `outline`. Never put a page action on a row of its own in the body. A crowded header follows Externa's item form: icon actions first, then the primary (a split button when it has alternatives).
2. **Progress never overlays other content.** No progress bar, spinner or banner positioned over content it does not belong to, such as a graph canvas or its legend. Progress lives in the control that started the work or takes its own space without moving the content. An in-place veil on the region being refreshed (`LoadingPreviewRegion`) is allowed.
3. **Status inside its action.** Totals, pagination progress and “loaded at” that describe an action live inside that action's button, never as extra lines. `@qiick/progressive-load-button`: Load → “Loading N of M” (click to stop) → “Loaded N · time” (click to refresh).
4. **Progressive content animates in.** Items that arrive in batches, such as graph nodes, appear with a short fade or scale. Under reduced motion (`prefers-reduced-motion` or `html.reduce-motion`) they appear at once.

Also in every archetype: the scope switcher (organisation, client, project) sits in the header, left of the actions; `description` carries only a short status, never prose ([page text](page.md#page-text)); navigation never goes in the header actions.

### Do and don't

```tsx
// Do: one header row. Status lives in the secondary action, left of the primary.
<AppLayout
    breadcrumbs={breadcrumbs}
    headerActions={
        <>
            <ProgressiveLoadButton state={state} loaded={loaded} total={total} loadedAt={loadedAt} onLoad={load} onStop={stop} />
            <Button><Plus />Add source</Button>
        </>
    }
>

// Don't: an action row in the body, status lines, a progress bar over the canvas.
<div className="flex justify-end"><Button>Load all</Button></div>
<p>Showing 200 of 1,000</p>
<p>Loaded at 10:42 <Button variant="link">Refresh</Button></p>
<div className="relative"><Progress className="absolute top-0" /><GraphCanvas /></div>
```

## Archetypes

| Archetype                       | Reference                                                                                                                              | Primary and secondary actions                                                                                     | Scope switcher | Status and summary                                                                          | Progress                                                          | Never                                                                                                               |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| List with filter bar            | Externa `collections/collections/index.tsx`                                                                                            | Header: secondary left, primary “New …” right                                                                     | Header         | Filter bar (selected count, bulk actions); page range in the table footer                   | Table skeleton in `TablePanel`; buttons show their own busy state | Create button in the body; a second filter row; “N of M selected” as a separate row                                 |
| Detail with view tabs           | Excubia `projects/show.tsx`                                                                                                            | Header: secondary left, primary right (Refresh, Approve)                                                          | Header         | Status badges in `subheader` or next to the breadcrumb; counts in the tabs                  | In the control; stale data stays visible                          | The same action repeated in the body; status badges among the actions                                               |
| Create, edit and settings forms | Externa `collections/items/form.tsx`; settings: Excubia `settings/general.tsx`                                                         | Header: icon actions, then Save (split when it has alternatives). Settings: `SettingsFormActions`                 | Header         | Field errors and the Save bar                                                               | Save button `aria-busy`                                           | An `h1` with a Cancel and Save row in the body; several submit buttons                                              |
| Review or confirm set           | Instituta `brain/review-decisions.tsx`                                                                                                 | Header: Cancel set (`destructive-outline`) left of one primary whose label is the outcome (“Approve 3, Reject 1”) | Header         | One summary panel (state, scope, expiry, processed count), then the filter bar in `filters` | Processed count inside the summary panel                          | Intro prose in `description`; the filter bar in the body; a separate “N of M selected” row                          |
| Visualisation (graph, charts)   | Instituta `brain/graph.tsx` after [instituta-core #1070](https://github.com/qiick-io/instituta-core/pull/1070) (target until it lands) | Header: load action (`ProgressiveLoadButton`) left of the primary                                                 | Header         | Inside the load action; the legend belongs to the canvas                                    | Inside the load action; layout work as an in-flow region          | “Showing part of …” rows; a progress bar or banner over the canvas; nodes popping in without animation              |
| Dashboard                       | Externa `dashboard.tsx`                                                                                                                | Usually none; a refresh or period action in the header                                                            | Header         | `description` as scope and range (“excubia-app, last 30 days”); numbers in KPI tiles        | In each card, keeping its height                                  | Setup or sync cards with their own primary button in the body                                                       |
| Split pane (chat, files)        | Externa `chat/index.tsx`, `admin/files/index.tsx`                                                                                      | Header: new chat or upload menu                                                                                   | Header         | Filter bar; selection toolbar replaces it while items are selected                          | Inside the pane or list column                                    | A fixed floating progress panel over the content (upload progress belongs to the upload control or the queue panel) |

Secondary header actions use `outline` (text buttons, or `HeaderIconButton variant="outline"` for icon-only ones), as on the Externa reference pages. `ghost` stays for inline and toolbar actions inside the content ([page.md](page.md#header-actions)).

## Pages that do not follow their archetype yet

Follow-ups, read on `develop` on 2 January 2027. Not fixed by the change that added this page.

- Instituta `brain/graph.tsx`: the reference for visualisation once [instituta-core #1070](https://github.com/qiick-io/instituta-core/pull/1070) lands, which moves “Showing N of M” and “Loaded at … Refresh” into the header button with a polite live region. Until then: those two status lines above the graph. Still open after it: the first-sync card in `subheader` with its own default-variant “Open item” button.
- Instituta `brain/review-decisions.tsx`: Cancel set in the summary panel instead of the header; intro prose in `description`; `FilterBar` in the body; separate “N of M selected” row.
- Instituta `dashboard.tsx`: first-sync card with progress bar and “Open item” in the body; `dashboard/activity.tsx`: “Showing N of M used items” text.
- Instituta `brain/proposals.tsx`, `brain/proposals/show.tsx`, `brain/tables/index.tsx`: prose in `description`; extra status rows in `proposals.tsx`.
- Instituta `brain/sources.tsx`: heading and sync card above the page layout.
- Instituta `admin/users/index.tsx`: “Invitations” navigation link in the header actions.
- Excubia `projects/show.tsx`: pin button and system badge among the header actions; Refresh repeated in the stale-report alert.
- Excubia `dashboard.tsx`: scope `Select` in `filters` instead of the header.
- Externa `collections/items/items-calendar.tsx`: “Showing N of M items in this month” row.
- Externa `admin/files` upload indicator: fixed floating panel with progress over the content.
- Externa `admin/mcp-oauth-clients/index.tsx`, `admin/pending-tool-calls/index.tsx`, `collections/items/revisions.tsx`: prose in `description`.
- Signaculum `organisations/index.tsx`, `organisations/show.tsx`, `admin/agents/index.tsx`: headings and primary buttons in the body, no header actions.
- Signaculum `organisations/settings.tsx`: several submit buttons in the body.
- Roles forms in Excubia, Externa and Instituta (`admin/roles/form.tsx`): `h1` with Cancel and Save row in the body.
- All four products: `api-key-effective-access.tsx` hand-builds the preview veil instead of installing `LoadingPreviewRegion`.
