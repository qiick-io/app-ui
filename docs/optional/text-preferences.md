# Text preferences

Readers can enlarge text or choose a different sans-serif font while using the app. Each control works independently, so readers can keep the combination that suits them.

**Use when:** the app offers reading preferences in Settings → Appearance.

**Skip when:** the product has no appearance settings and relies on browser preferences.

**Registry:** `text-preferences` (`TextPreferences`, `applyTextPreferences` and `qiick-text-preferences.css`). **Playground:** `#/text-preferences`.

## Rules

- Place the two Select controls together in Settings → Appearance. Store their values alongside the app's other accessibility preferences and apply them before the app renders where possible.
- Import `qiick-text-preferences.css` after the theme. Apply the preferences on the document root so the shell, pages and portalled overlays inherit them.
- Larger text sets the root font size to 125% of the browser's default. The alternative font uses Verdana with locally available sans-serif fallbacks. [British Dyslexia Association style guide](https://cdn.bdadyslexia.org.uk/uploads/documents/Advice/style-guide/BDA-Style-Guide-2023.pdf)

## Keyboard and accessibility

- The Select controls take their accessible names from visible labels (registry Select, not native `<select>`).
- Verify your product's critical flows with the larger setting and browser zoom, including reflow at 320 CSS pixels and lossless text resize to 200%.

## i18n

`textPreferences.size`, `textPreferences.font`, `textPreferences.defaultSize`, `textPreferences.larger`, `textPreferences.defaultFont`, and `textPreferences.verdana`.
