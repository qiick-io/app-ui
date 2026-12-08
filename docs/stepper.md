# Multi-step flows

**Registry:** `stepper`.

**App-ui example:** the [stepper demo](../playground/src/demos/stepper.tsx).

A flow that takes the user through ordered steps (a wizard in a drawer, a first-run setup, an import, onboarding) shows where the user is with a `Stepper` in its header: numbered circles joined by a line, a check mark on finished steps, the current step filled, and an optional short description per step. Plain text such as "Choose · Connect · Review" says neither which step is current nor which ones are done, so products never use it.

## Where it sits

- **Drawer or dialog:** in `DrawerHeader` / `DialogHeader`, under the title and description, across the full width. The body scrolls; the stepper stays pinned with the header ([forms.md](forms.md#sticky-header-and-footer)).
- **Page (setup, onboarding):** at the top of the page content, above the step's form.
- The footer keeps the flow's buttons: **Back** (outline) and the primary **Continue**, which becomes the final action on the last step ("Add source", "Finish setup").

```tsx
<DrawerHeader>
    <DrawerTitle>{t('sources.add.title')}</DrawerTitle>
    <Stepper
        aria-label={t('sources.add.stepsLabel')}
        steps={[
            { id: 'choose', title: t('sources.add.steps.choose') },
            { id: 'connect', title: t('sources.add.steps.connect') },
            { id: 'review', title: t('sources.add.steps.review') },
        ]}
        currentStepIndex={currentStepIndex}
        onStepSelect={setCurrentStepIndex}
    />
</DrawerHeader>
```

## Behaviour

- The app owns the flow: `currentStepIndex`, the form state (`useForm`) and validation. The stepper only reflects it.
- **Finished steps** are buttons when the flow passes `onStepSelect`: the user goes back to change an entry, and the flow keeps everything already entered (one `useForm` for the whole flow, never a form per step that unmounts).
- **The current step** is not a button and carries `aria-current="step"`.
- **Upcoming steps** are not selectable unless the flow allows it with `canSelectStep` (a non-linear setup, or a step whose inputs are already valid). Never let the user skip a step that still needs input.
- Without `onStepSelect` no step is a button: use it for flows where going back would lose work the server already did.

## Layout

- The stepper always fills the width of its container (drawer, dialog or page): don't wrap it in a narrower box.
- `orientation="horizontal"` (default): steps share the width evenly, each label centred under its circle, and the connectors stretch between the circles; titles wrap, so three or four short steps fit a 390px drawer.
- `orientation="vertical"`: more than four steps, or descriptions longer than a few words, in a narrow container; also a setup page's side column.
- `size="default"` (32px circles) in headers; `size="small"` (24px) only where the header is already dense.

## Wording

- Step titles are one or two words in sentence case, a verb or a noun ("Choose", "Connect", "Review"; "Account", "Organization", "Mail").
- A description is a few words naming what the step asks for ("Source type"). Skip it when the title says enough.
- Pass translated strings. The default accessible name of the `nav` ("Progress") and the screen-reader suffix of finished steps (", completed") are translated in English, Italian and German; pass `aria-label` when one screen has more than one stepper or a more specific name helps.

## Accessibility

- A `nav` with an accessible name around an `ol`, so screen readers announce the step count and position.
- Only selectable steps are native buttons (Tab, Enter, Space); the keyboard never stops on a step it cannot open.
- Focus follows the step's shape: a round 2px `ring` with a 2px offset around the circle, plus an underlined title, never a square box. Connectors stop 8px short of each circle so the ring never touches them or the label (WCAG 2.4.7, 2.4.11).
- State never relies on colour alone: finished steps show a check mark and the hidden word "completed", the current step `aria-current`.
- Colour transitions stop under `prefers-reduced-motion`. Check the flow in light and dark.
