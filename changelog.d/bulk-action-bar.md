### Added

- **Bulk action bars (F63).** A standards rule and a drift check for the bar over selected rows: `bulkActions` is a list, and products build no bar of their own. It warns until a product adopts F63 and is enforced from 2027-03-01.
- **Error messages.** A standards rule: name the item, the reason and the next step. In a bulk action, one item that cannot be processed never stops the others.

### Changed

- **`filter-bar`.** `bulkActions` takes a list of `{ id, label, icon, onSelect, isDestructive, isDisabled }` instead of markup. The bar renders every button with an icon, in `outline` or `destructive-outline`. The product's Ask AI control goes in the new `bulkAiAction`. Screen readers hear the number of selected rows when it changes.
- **`actions-overflow`.** Destructive actions use `destructive-outline`, because the filled style is reserved for the confirmation.

### Removed

- **`data-table-toolbar`.** `selectedCount`, `onClearSelection` and `bulkActions`. No product uses them. `filter-bar` has the only selection bar.

### Upgrade notes

- When you update `filter-bar`, turn the `bulkActions` markup into a list. `npm run types:check` names every place.
