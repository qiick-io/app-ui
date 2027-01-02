### Added

- **Page archetypes.** [`docs/page-archetypes.md`](docs/page-archetypes.md) says, for each kind of page, where the primary and secondary actions, scope switcher, status and progress go, with a reference page and the pages that do not follow it yet. UI rule 27 adds the general rules: page actions in the header (secondary left of the primary), progress never over other content, status inside its action, and progressive content that animates in except under reduced motion.
- **`progressive-load-button`.** `ProgressiveLoadButton` is a header action for progressively loaded content: Load, “Loading N of M” (click to stop) and “Loaded N · time” (click to refresh), announced in a polite live region. Merge the `progressiveLoad.*` locale keys.

### Changed

- **Secondary header actions use `outline`.** Outline text buttons or `HeaderIconButton variant="outline"`, as in Externa; `ghost` stays for inline and toolbar actions inside the content ([`docs/page.md`](docs/page.md#header-actions)).
