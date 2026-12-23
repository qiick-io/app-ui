# App shell

The frame around every authenticated page: a two-tone sidebar on the left, a framed content panel with a header on the right.

**Registry:** `app-shell` (`AppShell`, `AppContent`, `AppSidebarHeader`, `Breadcrumbs`), `sidebar`, `notifications` (`NotificationsBell`), `nav-user` (`NavUser`, `UserMenuContent`, `UserInfo`), `user-avatar` (`UserAvatar`, `ConnectionDot`), `avatar`, `assistant-panel`, `tooltip`.

**App-ui example:** the [demo shell](../playground/src/screens/demo-shell.tsx) composes the shared shell, sidebar groups, header and footer. Wire the product's navigation and shared props at the same boundaries.

## Rules

The Assistant is optional. Products that offer it follow [the Assistant pattern](chat-and-assistant.md). Multi-organisation products can adopt the [sidebar organisation switcher](optional/org-switcher.md).

Use the shared `NavUser` and give its version line the deployed version, short SHA and commit URL. Pass the reporting URL to `UserMenuContent.reportBugHref` so **Report a Bug** is reachable on every authenticated screen.

- `<Sidebar collapsible="icon" variant="inset">`: the sidebar and the frame around the content share `--sidebar`; the content panel is `--background` with a light `border-sidebar-border/40` frame. In dark mode that is the two-tone shell (sidebar `#17232C` over background `#0E171E`).
- Records under a nav item (pinned, needs attention) and a sidebar filter field: the optional [sidebar entities](optional/sidebar-entities.md) pattern.
- Sidebar order: logo (size `lg` menu button) → optional organisation switcher → primary navigation beginning with **Dashboard** → other product groups → footer (external links, notifications bell (`docs/notifications.md`), user menu) → build line rendered by `NavUser` **under** the user menu. See the version line below.
- **Version line:** `v<version> · <build>`, for example `v0.1.0-beta.1 · 3f9c2ab`. Never a placeholder such as `vdev` in production.
    - **Version:** the `version` of the app's `composer.json`, set by the release. Without it (local development) the line reads `dev`.
    - **Build ID:** it must describe the code that is running, so it comes from the first of these that has one: (1) `APP_BUILD` (`config('app.build')`), set **per deploy** by whatever deploys the app (CI, `docker build --build-arg APP_BUILD=$(git rev-parse HEAD)`, a deploy script that replaces the value each time), never a static value; the product's release workflow passes it to its published image; (2) a file written by the app's own build step when the app is the root of a git checkout, `bootstrap/cache/build.json` (commit and build time), written by an `<app>:record-build` command that Composer runs in `post-autoload-dump`, best effort (no git, no failure), which removes a stale file when it cannot record, and which `.dockerignore` excludes; (3) optionally a hosting platform's own commit variable, never required; (4) nothing: the line shows only the version.
    - A 7–40 character hex build ID is shortened to 7 and links to the commit in the product's own repository (`target="_blank"`, `rel="noopener noreferrer"`, accessible name that includes the localized “opens in a new tab” notice, for example `userMenu.buildCommit`); any other label is shown as is, unlinked. A fork that must not link upstream sets `APP_BUILD` to a label. Reference: excubia-app#425 (`SystemHealthService::appBuild()`, `excubia:record-build`, `docs/self-hosting.md#version-and-build-id`).
- Active item: straight full-height bar on the left (`before:border-l-[3px] border-l-sidebar-primary`, square left corners) plus `bg-sidebar-accent` (externa-core #463). Do not use rounded pills or dots.
- The Assistant item has the `sidebar-ai-nav` class (1px primary outline, shimmer on hover) and the `⌘J` hint. Clicking it opens `/ai`; ⌘J / Ctrl+J opens the side panel (see [chat-and-assistant.md](chat-and-assistant.md)).
- Header: `h-16` (`h-12` when collapsed), on the left the sidebar toggle, then `AppSidebarHeader`'s `leading` icons (the command palette's search, when the app adopts it), then the breadcrumbs; page actions on the right. Its bottom border runs edge to edge across the panel; it never floats.
- In a narrow header, keep the toggle and leading icons fixed, truncate individual items with the shared `Breadcrumbs`, and let actions scroll horizontally in their own region. `AppSidebarHeader` uses `useScrollRegion` to name the overflowing region and expose keyboard scrolling with a visible focus indicator.
- Below `sm` (640px) the breadcrumb is a single link back to the nearest ancestor whose URL is not the current page, with a left chevron and the accessible name “Back to <ancestor>” (`a11y.backTo`). A query string does not make another page. When no ancestor qualifies, it shows the page title without a link. The shared `Breadcrumbs` does this; pass it the full hierarchy at every width. The header always keeps 44px for it on phones, and the page actions keep their size and scroll in the remaining width.
- The sidebar toggle has a tooltip saying what a click does ("Collapse sidebar" / "Expand sidebar") with its shortcut (⌘B / Ctrl+B); header icon controls always name their shortcut in the tooltip rather than on the control.
- User menu (`nav-user`): avatar with the realtime connection dot, name, chevron; dropdown items share one left edge (icon column aligned). The app passes the user, its connection state (externa-core: `useEchoConnection()`), and `UserMenuContent` with its routes and hooks:

    ```tsx
    <NavUser user={user} connectionState={connectionState}>
        <UserMenuContent
            user={user}
            settingsHref={edit()}
            logoutHref={logout()}
            onNavigate={cleanup}
            onLogout={() => router.flushAll()}
            locale={{
                current: locale,
                options: availableLocales,
                onChange: changeLocale,
            }}
            appearance={{ value: appearance, onChange: updateAppearance }}
            accessibility={{
                highContrast,
                reduceMotion,
                onToggleHighContrast,
                onToggleReduceMotion,
            }}
        />
    </NavUser>
    ```

- Realtime dot (`ConnectionDot`): `bg-success` connected, pulsing `bg-warning` connecting, solid `bg-muted-foreground` off, `bg-destructive` offline.
- Presence on avatars (`UserAvatar isOnline`): `bg-success` when online, solid `bg-muted-foreground` when offline (never transparent).
- Avatars without a picture use the user's stable swatch (`avatar` with `userId`, theme tokens `--avatar-1` … `--avatar-10`).
