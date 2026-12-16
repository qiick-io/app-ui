# 0017 List row navigation and parent breadcrumbs

## Status

Accepted

## Date

2026-12-16

## Context

Opening a client row for editing hid the path to its products. The products page repeated the breadcrumb's back link in its header. The Clients header also gave the own company a separate navigation shortcut.

## Decision

A parent row opens its child list through the record-name link. Its Edit command belongs in the row actions menu. An editable leaf row opens its edit form or drawer. Nested pages link to their parent in the breadcrumb. The page header contains the title, the scope switcher if used, and one primary action. When the own company appears on the Clients list, its row comes first and is marked “Your company”.

## Alternatives considered

- Open editing from every row. That makes child records harder to discover.
- Make the table row itself a link. That replaces its native table semantics and makes independently interactive cells harder to use.
- Repeat the parent link in the page actions. That uses space needed by actions on the current page.

## Consequences

Pages with a parent-to-child path give the record-name link a real URL and preserve independent focus for row actions. Existing child lists can supply the destination without adding a route.

## Links

- [List row navigation](../list-page.md#row-navigation)
- [Page header actions](../page.md#header-actions)
- [Implementation pull request](https://github.com/qiick-io/app-ui/pull/473)
