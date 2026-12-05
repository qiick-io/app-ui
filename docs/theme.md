# Theme

**Registry:** `@qiick/theme` (the tokens) and one brand preset, such as `@qiick/theme-blue` or `@qiick/theme-signaculum`; every token is listed in [theme-tokens.md](theme-tokens.md).

**Copy from externa-core:** `resources/css/app.css`, `config/theme-presets.php`, `app/Services/Settings/ThemePresetService.php`, `resources/js/lib/theme-css.ts`; tests `tests/Unit/AppCssThemeDefaultsTest.php`, `scripts/a11y-contrast.mjs`.

## Shared base + brand-only presets

- The **base** holds the 25 surface tokens every app shares: backgrounds, the two-tone shell, cards, popovers, borders, text, status colours. In dark mode the shell is two-tone: sidebar `#17232C` over background `#0E171E`.
- A **preset** sets the 8 brand tokens only, in light and dark: `primary`, `ring`, `chart-1`, `chart-2`, `sidebar-primary`, `sidebar-accent`, `sidebar-accent-foreground`, `sidebar-ring`. Registry presets never set the `ai` tokens: AI stays violet in every product (`@qiick/theme-blue` is the example).
- Presets in externa-core: **Teal** (default, Externa), **Blue** (Excubia), Indigo, Violet, Rose, Slate. externa-core's runtime Violet preset re-points the `ai` roles to teal (`ai_override`) so AI never looks like the brand; a registry preset in a violet brand would have to do the same, and needs the maintainer's OK first.
- `app.css` fallbacks equal Teal (`AppCssThemeDefaultsTest`). A custom brand hex wins over the preset; the ring follows it only when it reaches 3:1 on the background.
- Declare one product preset in `qiick-standards.json` and import it after the shared base in `resources/css/app.css`. The built-in Teal uses the base with no extra preset import. Signaculum uses the Rose preset from `@qiick/theme-signaculum`.
- Registry drift checks byte-for-byte copies, limits the app stylesheet to one registry preset, and requires Signaculum's import when the declared preset is Signaculum. Keep surface tokens in the shared base.

## Formatting and localization

Install `@qiick/format`. Translate the interface with `react-i18next` and merge the registry's English, Italian, and German keys. In React, use `useTranslation()` and pass the active language to the date and number formatters when the product uses its own i18next instance. Pass the configured time zone for timestamps tied to an instant. Calendar-only inputs and values follow the [date picker](date-picker.md) contract instead.

The item copies Externa's `resources/js/lib/format.ts` and its scalar helper. It keeps existing display conventions, formats byte counts with the active locale, and does not change the stored value. Registry drift requires the item for products.

## Colours in code

- Tokens only: `bg-background`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-primary-foreground`, `bg-sidebar-accent`, …
- No hex, no raw palette (`bg-teal-600`), no arbitrary font sizes: `scripts/check-ui-tokens.mjs`.
- AI: `ai`, `ai-hover`, `ai-foreground`, `ai-bg`, `ai-text`, `ai-border` (violet).
- Status: `success`, `warning`, `destructive`, `info` (+ `-foreground`) for status only.

## Control scale

`sm` 24px / default 32px / `lg` 40px (`h-control-sm`, `h-control`, `h-control-lg`), the same height for button, icon button, input, input group, native select, select trigger, toggle. Default everywhere; `sm` only for compact inline actions; `lg` for rare large CTAs.

## Accessibility

WCAG 2.2 AA: text 4.5:1, UI and focus 3:1, in light, dark, high contrast and high-contrast dark. `npm run a11y:contrast` checks every pair for every preset in CI.
