# Show and hide sections

**Registry:** `collapsible-section` (on `collapsible`), `accordion`.

**App-ui example:** the [collapsible section demo](../playground/src/demos/collapsible-section.tsx).

A section that the user opens on demand always shows that it opens: a chevron that turns when it opens, and `aria-expanded` / `aria-controls` on its trigger. A plain button or link that reveals a section shows neither, so nobody can tell that it opens anything. Products never reveal a section with a plain button or a hand-rolled toggle.

## Which component

| The screen has                                                               | Use                             |
| ---------------------------------------------------------------------------- | ------------------------------- |
| one optional section of a form or detail view ("Advanced", "More options")   | `CollapsibleSection`            |
| several sections where opening one closes the others (FAQ, grouped settings) | `Accordion` (`type="single"`)   |
| several independent sections that each open on their own                     | `Accordion` (`type="multiple"`) |
| a list that grows ("Show all checks", "Show 12 more")                        | a `Button` with `aria-expanded` |
| a choice of views over the same content                                      | tabs ([page.md](page.md))       |

`CollapsibleSection` renders the whole trigger: the label, an optional hint under it in `text-muted-foreground`, and the chevron at the end. Do not compose `Collapsible` + `CollapsibleTrigger asChild` + `Button` yourself.

```tsx
<CollapsibleSection hint={t('sources.wizard.advancedHint')}>
    <Field>…</Field>
</CollapsibleSection>
```

## Wording

- The label is a noun phrase in sentence case: **Advanced** (the default, `collapsibleSection.advanced`) for settings most people keep at their defaults, **More options** for extra optional fields. Never "Show advanced" or "Click to expand": the chevron already says it opens.
- The hint names what is inside in a few words ("Visibility, sharing and sync schedule"), so the user knows whether to open it without opening it. Add one whenever the label alone does not say it.
- Pass translated strings; the default label is translated in English, Italian and German.

## Behaviour

- Closed by default. Open it by default (`defaultOpen`) only when it holds a value the user changed, and open it (controlled `open`) when the server returns an error for a field inside it.
- Radix unmounts the content while it is closed: keep the fields inside in the form's state (`useForm`), never as uncontrolled inputs, or a closed section drops their values on submit.
- In a drawer or dialog the section grows the body: only `DrawerBody` / `DialogBody` scrolls, the header and footer stay pinned ([forms.md](forms.md#sticky-header-and-footer)).
- The trigger is a native `button` (Enter and Space), with the shared focus ring; the chevron turn and the open / close animation stop under `prefers-reduced-motion`.
- A section with required fields is not optional: show those fields in the form instead.

## Check

Standards drift check **F51** (`standards/scripts/check-disclosure-toggles.mjs`) flags a `CollapsibleTrigger` without a chevron and a button that flips an open / show / expand state without `aria-expanded`. It warns until a product lists `F51` in `conventions.adopted` (it is enforced from 2027-03-01, with the other staged conventions); an exception is a `conventions.divergences.F51` entry with `reason`, `decision` and `review_by`.
