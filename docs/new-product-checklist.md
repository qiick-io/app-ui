# New-product blueprint checklist

Use this list with the [new-product guide](new-product.md). Verify user-facing flows in light and dark with keyboard navigation.

- [ ] Label the main navigation entry **Dashboard**. Include the Assistant only when the product offers it. [Shell](shell.md), [Assistant](chat-and-assistant.md)
- [ ] Adopt the sidebar organisation switcher when users need to move between organisations. [Shell](shell.md)
- [ ] Show the release version and linked short commit SHA below the user menu. [Build information](shell.md)
- [ ] Make **Report a Bug** available in the user menu throughout the authenticated app. [User menu](shell.md)
- [ ] Disable public registration. Use the shared first-owner fields, prefill the optional organisation name, let the owner rename it in Settings, and show the dedicated already-set-up page after the first claim. [Auth and setup](auth.md#first-run-setup)
- [ ] Use the invitation email, acceptance, and password or passkey flow when inviting users. [Auth and invitations](auth.md)
- [ ] Use the shared Roles page or document the applicable divergence. [Roles and permissions](roles-and-permissions.md)
- [ ] Choose dashboard content for the product and reuse the KPI tile and empty panel when needed. [Dashboard](dashboard.md)
- [ ] Use the shared filter bar on list pages. [List toolbar](list-page.md)
- [ ] Keep Name and Actions at the start and end of horizontally scrollable tables. [Pinned columns (F49)](list-page.md#standards-drift)
- [ ] Guard long forms against accidental navigation with unsaved edits. [Forms](forms.md)
- [ ] Show route progress and table skeletons while loading. Follow the common 403, 404, 419, 500, and 503 behavior. [List pages](list-page.md), [Error pages](error-pages.md)
- [ ] Format values with the shared locale-aware helpers, and translate interface copy in English, Italian, and German. [Formatting and localization](theme.md)
- [ ] Import the shared theme and apply one product preset, including the Rose preset for Signaculum. [Theme](theme.md)
- [ ] Mount the Cmd/Ctrl+K command palette and the `?` shortcuts dialog throughout the authenticated app. [Command palette](command-palette.md), [Keyboard shortcuts](keyboard-shortcuts.md)
- [ ] Publish API and MCP reference on the docs site. Include an OAuth clients list in the app only when it hosts MCP. [Reference and MCP clients](api.md#reference-and-mcp-clients)
