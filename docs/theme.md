# Theme

**Registry:** `@qiick/theme` (Teal base), `@qiick/theme-blue` (Excubia), `@qiick/theme-signaculum` (Signaculum Rose), and `@qiick/theme-beech` (Foruli). [Theme tokens](theme-tokens.md) shows the imports and every available token.

## Shared base + brand-only presets

- The **base** holds the 25 surface tokens every app shares: backgrounds, the two-tone shell, cards, popovers, borders, text, status colours. In dark mode the shell is two-tone: sidebar `#17232C` over background `#0E171E`.
- A **preset** sets the 8 brand tokens only, in light and dark: `primary`, `ring`, `chart-1`, `chart-2`, `sidebar-primary`, `sidebar-accent`, `sidebar-accent-foreground`, `sidebar-ring`. Registry presets never set the `ai` tokens: AI stays violet in every product (`@qiick/theme-blue` is the example).
- Run `new-product.mjs --help` to see the presets published by the current checkout. Select the Foruli palette with `--preset Beech`.
- A custom brand hex wins over the preset. The ring follows it when it reaches 3:1 on the background.
- Declare one product preset in `qiick-standards.json` and import it after the shared base in `resources/css/app.css`. The built-in Teal uses the base with no extra preset import. Signaculum uses the Rose preset from `@qiick/theme-signaculum`.
- Registry drift checks byte-for-byte copies, limits the app stylesheet to one registry preset, and requires Signaculum's import when the declared preset is Signaculum. Keep surface tokens in the shared base.

## Formatting and localization

Install `@qiick/format`. Translate the interface with `react-i18next` and merge the registry's English, Italian, and German keys. In React, use `useTranslation()` and pass the active language to the date and number formatters when the product uses its own i18next instance. Pass the configured time zone for timestamps tied to an instant. Calendar-only inputs and values follow the [date picker](date-picker.md) contract instead.

The item copies Externa's `resources/js/lib/format.ts` and its scalar helper. It keeps existing display conventions, formats byte counts with the active locale, and does not change the stored value. Registry drift requires the item for products.

- **Dates:** store and transport UTC as RFC 3339 instants (F53). Display in the user’s locale (app language refined by the browser region of the same language) with `formatDateTime(value, options, language, user.timezone, preferences)`. Supply an IANA zone such as `Europe/Berlin`; unset or obsolete account zones fall back to the browser. Account `dateStyle`, `timeStyle` and `hourCycle` shape default timestamp displays. Explicit format options still control date-only and time-only contexts. Use numeric `formatRelativeTime` only in dense feeds and expose the absolute time accessibly (for example screen-reader text next to the relative label), not only in a `title` tooltip.
- **Numbers:** all numbers through `formatNumber` / locale. Byte sizes through `formatBytes`. Money through `formatMoney` with an explicit ISO currency code from the server (never hard-coded symbols in copy). Prefer major units in the API (decimal string) and format only in the UI.

Registry, playground and product lint (the synced `qiickStandards` / `.oxlintrc.standards.json` pack) forbid direct `.toLocaleString()`, `.toLocaleDateString()` and `.toLocaleTimeString()` (member access and destructuring). Use `@qiick/format` or an explicit `Intl.*` formatter. The i18n check runs `check-i18n-plurals.mjs --fleet-parity` for the registry and product starter locales so counted strings use i18next plural groups and EN/IT/DE keys and placeholders stay in sync.

## Capitalisation and microcopy

**Sentence case** for headings, buttons, tabs, menu items and empty-state titles (proper nouns and product names keep their casing; the app-ui check allow-lists fleet names such as “Super Admin”). Buttons use a clear verb (“Save changes”, “Delete user”). Tone is direct and calm; no exclamation marks in routine UI; en / it / de stay parallel. `npm run lint` runs `scripts/check-sentence-case.mjs` over the registry English locale only (pass another JSON path to check a product file locally; it is not a product CI gate yet).

Use the localized equivalent of **New user** for a creation launcher and drawer title where that reads naturally. First-use copy can say **Create a user**. A create or save submit names the action and object, such as **Create user**, **Create API key** or **Save changes**, even when the title already names the record. Use the [destructive confirmation copy](destructive-actions.md) for target names, counts and consequences.

## Colours in code

- Tokens only: `bg-background`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-primary-foreground`, `bg-sidebar-accent`, …
- No hex, no raw palette (`bg-teal-600`), no arbitrary font sizes: `scripts/check-ui-tokens.mjs`.
- AI: `ai`, `ai-hover`, `ai-foreground`, `ai-bg`, `ai-text`, `ai-border` (violet).
- Status: `success`, `warning`, `destructive`, `info` (+ `-foreground`) for status only.

## Control scale

`sm` 24px / default 32px / `lg` 40px (`h-control-sm`, `h-control`, `h-control-lg`), the same height for button, icon button, input, input group, native select, select trigger, toggle. Default everywhere; `sm` only for compact inline actions; `lg` for rare large CTAs.

## Accessibility

WCAG 2.2 AA: text 4.5:1, UI and focus 3:1, in light, dark, high contrast and high-contrast dark. `npm run a11y:contrast` checks every pair for every preset in CI.
