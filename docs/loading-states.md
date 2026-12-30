# Loading states

When data takes a moment, the UI must stay stable and announce progress to assistive tech.

**Registry:** `loading-preview-region` (`LoadingPreviewRegion`), `settings-form-actions` (Save bar), `spinner`, `skeleton`.

**Copy from externa-core:** Inertia progress bar in `resources/js/app.tsx`; table skeletons on first paint in list pages; MCP OAuth consent partial reload (after it adopts `LoadingPreviewRegion`).

## Choose the pattern

| Situation                                                 | Pattern                                                                                                                                              |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full navigation (another page or view)                    | Inertia / router progress at the top; the old page stays until the visit completes.                                                                  |
| First load of a list with no rows yet                     | Table skeleton rows inside `TablePanel`, or the page empty state when the dataset is empty and not loading.                                          |
| Form submit                                               | Disable the control, `aria-busy` on the submitting button or `SettingsFormActions`; optional `sr-only` "Saving…".                                    |
| Partial reload (filters, live preview, consent recompute) | **`LoadingPreviewRegion`**: keep the previous content, centred `Spinner` overlay, `aria-busy` on the region, polite `aria-live` with `a11y.loading`. |
| Background queue polling                                  | Show the last known progress until the next poll; do not clear counts to zero between polls (see product runbooks).                                  |

## Partial reload

Wrap the block that should not jump:

```tsx
<LoadingPreviewRegion isLoading={isPreviewLoading} className="min-h-[12rem]">
    <SummaryCard data={preview} />
</LoadingPreviewRegion>
```

- **Do not** replace the whole card with an empty skeleton on every keystroke.
- **Do** set a minimum height on the region when layout shift would move focus (narrow settings panes, fixed-height scroll areas).
- Pair with `role="status"` / `aria-live` on text that changes when loading finishes.

## Accessibility defaults

- `aria-busy={true}` on the element that is updating (region, button, list).
- Icon-only loading: `sr-only` label from `a11y.loading` or a specific key.
- Route-level errors use [error-pages.md](error-pages.md); recoverable list errors keep the toolbar and show an inline alert.
