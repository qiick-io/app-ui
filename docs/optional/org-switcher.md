# Sidebar organisation switcher

People who belong to multiple organisations can switch context from the authenticated shell.

**Use when:** people regularly work across organisations within one account.
**Skip when:** the product has one organisation or organisations are just records in a list.

**Registry:** `org-switcher`. **Playground:** the `org-switcher` entry in the catalogue.

## Rules

Adopt `org-switcher` in `qiick-standards.json`. Mount `OrgSwitcher` below the logo and above primary navigation. Pass the current organisation and the authorized membership list. The component shows the active organisation and hides the control when there is no other organisation to switch to.

## Keyboard and accessibility

The trigger is a sidebar button named for the current organisation. The menu exposes the active organisation as its checked option. Arrow keys move between options, Enter selects and Escape closes the menu and restores focus.

## i18n

Use `orgSwitcher.label`. Organisation names are user data.

## Backend

The product owns the switch action. Authorize the requested organisation on the server and redirect to a page within the new context. Update the shared active ID from the resulting response. Keep the current organisation on a failed switch and show the request error.
