# Loading states

When data takes a moment, the UI must stay stable and announce progress to assistive tech.

**Registry:** `loading-preview-region` (`LoadingPreviewRegion`), `progressive-load-button` (`ProgressiveLoadButton`), `settings-form-actions` (Save bar), `spinner`, `skeleton`.

**Copy from externa-core:** Inertia progress bar in `resources/js/app.tsx`; table skeletons on first paint in list pages; MCP OAuth consent partial reload (after it adopts `LoadingPreviewRegion`).

## Choose the pattern

| Situation                                                      | Pattern                                                                                                                                                                          |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full navigation (another page or view)                         | Inertia / router progress at the top; the old page stays until the visit completes.                                                                                              |
| First load of a list with no rows yet                          | Table skeleton rows inside `TablePanel`, or the page empty state when the dataset is empty and not loading.                                                                      |
| Form submit                                                    | Disable the control, `aria-busy` on the submitting button or `SettingsFormActions`; optional `sr-only` "Saving…".                                                                |
| Partial reload (filters, live preview, consent recompute)      | **`LoadingPreviewRegion`**: keep the previous content, centred `Spinner` overlay, `aria-busy` on the region, polite `aria-live` with `a11y.loading`.                             |
| Background queue polling                                       | Show the last known progress until the next poll; do not clear counts to zero between polls (see product runbooks).                                                              |
| Progressive load started from the page header (graph, batches) | **`ProgressiveLoadButton`** in the header actions: Load → “Loading N of M” (click to stop) → “Loaded N · time” (click to refresh). New items fade in; none under reduced motion. |

## Progress never covers other content

A progress indicator never overlays other content below it: no absolutely positioned bar, spinner or banner on top of a graph, its legend, a table or a card that it does not belong to. Put the progress in the control that started the work (button `aria-busy`, the count in its label) or give it its own space in the layout that does not move the content. Status about the work (totals, “showing N of M”, pagination progress, “loaded at”) lives inside that control, never as extra lines above or below the content ([page archetypes](page-archetypes.md#general-rules)).

This is about layout overlap, not about loading veils. An in-place veil on the same region that is being refreshed (`LoadingPreviewRegion`: the previous content dimmed under a spinner while it reloads) is an allowed loading state.

## Progressive loading

```tsx
// In AppLayout headerActions: secondary left of the primary.
<>
    <ProgressiveLoadButton
        state={state}
        loaded={loaded}
        total={total}
        loadedAt={loadedAt}
        onLoad={load}
        onStop={stop}
    />
    <Button>
        <Plus />
        Add source
    </Button>
</>
```

- **Do** keep what has arrived when the user stops, and keep the last count and time in the button.
- **Don't** add a “Showing N of M” line, a “Loaded at … Refresh” line, or a progress bar over the canvas.
- Items that arrive in a batch appear with a short fade or scale (150–250 ms). Under reduced motion (`prefers-reduced-motion: reduce` or `html.reduce-motion`) they appear at once; canvas and JavaScript animations check both, since CSS `motion-safe:` alone misses the in-app setting.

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
