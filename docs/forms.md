# Forms

**Registry:** `field`, `field-help`, `input`, `textarea`, `select`, `combobox`, `checkbox`, `switch`, `radio-group`, `drawer`, `dialog`, `form-footer-actions`, `unsaved-changes-guard`, `settings-form-actions`, `paginated-multi-select`, `use-focus-first-invalid`, `slugify`, `use-slug-autofill`. (`native-select` only for the [exceptions](#selection-controls) below.)

**App-ui starting point:** use the starter kit's Settings forms and the shared [settings form demo](../playground/src/demos/settings-form-actions.tsx). Compose create/edit forms in a **right drawer** (or a full page when the URL should be shareable) with the product's typed FormRequest — never a Sheet. See [authorization in FormRequests](roles-and-permissions.md#resolver-and-formrequest).

## Page, drawer or dialog

Pick the first row that fits. A form with **exactly three** fields follows the drawer row when any field is more than a single control (permissions, date range, scoping); otherwise a dialog is fine.

| The record has                                                                | Use                                                                                     |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| more than about three fields, or any section, created or edited from its list | a **right drawer** (`Drawer direction="right"`, vaul), opened from the list page        |
| many fields, sections, tabs, or its own URL worth sharing                     | a **full page** (`/things/create`, `/things/{id}/edit`) with actions in `headerActions` |
| a confirmation, one or two fields, or showing a one-time result               | a **dialog** (rename; the API key secret after create)                                  |
| settings of the app or the user                                               | the settings page (`docs/settings.md`): `<Form>` and the sticky Save bar                |

API key create (name, permissions, expiry, restrictions, product scoping) is a **drawer**. After it saves, the plain-text secret is shown once in a **dialog** (`ApiKeySecretDialog`); that dialog is the one-shot result, not the form ([api-keys.md](api-keys.md)).

`Sheet` is for read-only side panels (details, notifications), never for a form. Install `@qiick/use-drawer-deep-link` to open a drawer form from `?new=1` or `?edit=12` when its page mounts. Call `syncNew` or `syncEdit(id)` when the user opens a drawer, and `syncClosed` after the unsaved-changes guard approves closing it. These calls replace the current URL and preserve unrelated filters and Inertia history state. Treat the raw `?edit=` string as an untrusted id: look it up in already-loaded rows, or validate it before building a fetch URL.

### Sticky header and footer

Create/edit drawers and dialogs share the same chrome by default (`DialogHeader` / `DialogBody` / `DialogFooter`):

- **Sticky header** (title, description, close) and **sticky footer** (actions) stay visible.
- Only the **body** scrolls (`DrawerBody` / `DialogBody`).
- The overlay is capped to the viewport (`max-h-dvh` / `max-h-[min(90dvh,…)]`); on phones a drawer or dialog is **full height**.

Short one- or two-field dialogs use the same default: they simply do not scroll. Call sites without `DialogBody` stay compatible — `DialogHeader` / `DialogFooter` (and bare `FormFooterActions`) are recognized by **component identity** (not `data-slot` props) and stay pinned; middle children are wrapped in a scrolling body automatically. A single Form-like wrapper around the slots is rebuilt in place so submit buttons keep their form owner. When a footer still sits inside a scrolling Form render-prop body, `DialogFooter` is also `position: sticky; bottom: 0` so it stays visible without call-site edits. Use `DialogContent layout="legacy"` only for special panels that manage their own overflow (command palette). Every product that installs `dialog` must take the matching `command` item so its palette keeps `layout="legacy"`.

`AlertDialog` confirmations and one-time secret results (`ApiKeySecretDialog` / `SecretOnceDialog`) stay on `AlertDialog` (compact centred panels). Dialog-based confirmations (for example remove passkey) use the same sticky/full-height chrome as other dialogs. The secret acknowledgment can still block Esc.

Do not put `max-h-* overflow-y-auto` on a hand-rolled wrapper around the form: use `DrawerBody` / `DialogBody` so header and footer never scroll away.

On a narrow drawer, `FormFooterActions` wraps: the Cancel/primary cluster does not shrink, and auxiliary/destructive actions move to the next row before the primary is clipped.

## Fields and errors

Every control sits in a shadcn `Field`. Use `noValidate` on the form and render server validation inline. See [slug and technical keys](#slug-and-technical-keys) for optional availability feedback.

```tsx
<Field data-invalid={errors.email ? true : undefined}>
    <FieldLabel htmlFor="email">{t('users.form.email')} *</FieldLabel>
    <Input id="email" required aria-invalid={Boolean(errors.email)} aria-describedby="email-error" … />
    <FieldError id="email-error">{errors.email}</FieldError>
</Field>
```

- Group with `FieldGroup` / `FieldSet` and `FieldLegend`. Use `FieldDescription` for short hints.
- Put one localized `requiredHint` line at the start of the form. End every required field label with ` *` and expose the requirement on the control using native `required` or `aria-required` for a custom control.
- **Long forms use sections.** Split multi-section drawers and pages with short section titles and a `Separator` between them (for example Key details, Permissions, Expiry). Do not leave a long flat field stack.
- **Long help uses `FieldHelp`.** Install `@qiick/field-help`: a “?” control that opens a popover by tap, click or keyboard (never on focus alone, so it works on touch and does not cover a drawer that just opened). Keep live errors and the required-field hint visible; move paragraph-length explanations into the popover so the form stays scannable.
- No `InputError` or hand-made error paragraphs: `FieldError` only.

### Admin user passwords

When an administrator sets a user's credentials, use the shared [new-password field](auth.md#new-password-fields). Require a password on create. On edit, label the field **New password**, mark it optional, and omit it from the update when blank so the current password stays in place. If the form offers a password generator, show it on create.

### Placeholders

A placeholder is never a value. When it shows an example input, it starts with the localized example prefix, so it cannot be mistaken for a filled field: “e.g. Claude, ChatGPT” in English, “es. Claude, ChatGPT” in Italian, “z. B. Claude, ChatGPT” in German. Otherwise it is a short instruction (“Search people…”, “Choose a level”). Never use a bare name, path or address (“Cursor”, “rules/engineering”, “203.0.113.4”) as a placeholder, and never put the only explanation of a field in its placeholder: the label and `FieldDescription` carry it. Date and time inputs show their format example in the hint, not as an “e.g.” placeholder ([date-picker.md](date-picker.md)).

- Labels, hints and errors go through `t('…')`; Laravel's validation messages come translated from `lang/<locale>/validation.php`.
- **Error wording:** say what happened and how to fix it in plain language; match the field label; no jargon, no “please” / “sorry” / “invalid”, no humour. Keep the same string on the field and in any summary. Prefer Laravel `lang/*/validation.php` messages that already follow this.

## Selection controls

Pick the first row that fits. F50 checks product `resources/js` for native `<select>` / `NativeSelect` outside the exceptions below.

| The choice is                                                                                                            | Use                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a short fixed list (about **ten options or fewer**: sort fields, access levels, two or three statuses)                   | registry **Select** (`@qiick/select`)                                                                                                                                                   |
| a long or searchable list (time zones, countries, users, projects, anything over ~10, or options loaded from the server) | registry **Combobox** (`@qiick/combobox`, Popover + Command with search). Put the user's current time zone (or other "current" value) first in the options when the list is IANA zones. |
| multi-choice (several records, chips)                                                                                    | **PaginatedMultiSelect** (`@qiick/paginated-multi-select`); `multiple={false}` is the single server-searched picker                                                                     |

**Selected state.** In every single-choice menu and picker (Select, Combobox, `DropdownMenuRadioItem`, single-select PaginatedMultiSelect) the selected row shows a **check mark at the end of the row**, never a radio dot. Keyboard navigation keeps the active (highlighted) background. Combobox exposes the committed choice with `aria-current` / `data-checked` while cmdk’s `aria-selected` tracks the keyboard highlight.

**Combobox form and remote contracts.** Pass `name` / `required` / `aria-invalid` / `aria-describedby` like a native control (`name` renders a visually hidden text input so HTML constraint validation can block an empty required submit). Omit `aria-label` when a visible `FieldLabel` already names the control via `htmlFor` / `id`. For server-filtered lists set `shouldFilter={false}`, handle `onSearchChange`, and set `isLoading` so a pending request replaces stale rows instead of leaving them selectable.

**Native `<select>` / `NativeSelect` is not allowed in product UI.** The registry still ships `native-select` for these named exceptions only:

1. `components/ui/native-select.tsx` — the primitive itself.
2. `grouped-view-tabs` below `sm` — one native select of every view, as [docs/optional/grouped-tabs.md](optional/grouped-tabs.md) requires.

A product that needs another exception records it under `conventions.divergences.F50` (`reason`, `decision`, `review_by`) and names the path in the PR; do not invent a third call site quietly.

Use the shared [date and time pickers](date-picker.md) for all temporal form fields. F48 checks product source for native date and time inputs.

## Record ids

Record-bearing items (`paginated-multi-select`, `user-avatar`, `files-grid`, `nav-user`, `api-key-list-row`, `chat-pinned-bar`) type ids as `RecordId` from `@qiick/record-id`: `string | number`. Pass the UUID string an API exposes; numeric ids keep working while an app migrates (fleet decision 2026-11-20). Ids are compared strictly as the same type: `'7'` and `7` are different records, so never coerce one with `Number()` or `parseInt()` before passing it to an item.

`paginated-multi-select` uses `RecordId` for `PickerOption.id`, `value` and `onChange`, so a selection round-trips with the exact id the endpoint returned.

## Slug and technical keys

Create forms with a name and a slug follow [Name → slug on create](#name--slug-on-create) (hard rule 23). On edit, start with the saved slug and preserve it when the name changes. Normalize editable slugs and technical keys with `@qiick/slugify`: `useSlugAutofill` / `slugify` for name→slug suggestions (canonical Laravel parity); `slugifyInput` / `fieldKeyInput` while typing the slug or key (keep a trailing separator); `slugify` / `fieldKeyFinalize` on blur and before submit (`fieldKeyFinalize` keeps internal underscores). Keep existing underscore field keys readable when the user leaves a complete valid key alone. When a form already has a server-backed availability check, it may show a duplicate inline before submit (debounce, cancel stale results, exclude the current record on edit); a submit error takes precedence. The save endpoint still validates format and uniqueness.

## Submitting

- Drawers and multi-step pages: `useForm` (`setData` / `setDefaults` when the drawer opens, `transform` to drop empty optional values, `preserveScroll: true`, `reset()` on success). Simple pages: `<Form {...store.form()} resetOnSuccess noValidate>{({ processing, errors }) => …}</Form>`. Routes from Wayfinder.
- Put footer actions through `FormFooterActions` ([Footer actions](#footer-actions)), never a hand-rolled button row.
- Put an [unsaved-changes guard](#unsaved-changes) around every long form. Cancel, Esc, the header close control and `onOpenChange(false)` must all go through `confirmLeave`.
- Success: the drawer closes and `toast.success()` confirms (`docs/notifications.md`); field errors stay inline. Use `toast.error()` only for failures that are not about a field. Validation after submit follows [Validation errors and focus](#validation-errors-and-focus-wcag-331): one assertive announcement and focus on the first invalid control (no toast, so Sonner’s polite region does not compete).

## Validation errors and focus (WCAG 3.3.1)

When a submit returns field validation errors, the first invalid control must become visible and focused. Long drawers leave that field off-screen when the user submitted from the footer; a step-up (password) dialog that closes before the errors paint makes the failure look like a silent no-op.

1. Keep each error on its `Field` (`aria-invalid="true"`, `data-invalid={Boolean(error) || undefined}`, `FieldError`, `aria-describedby`) as in [Fields and errors](#fields-and-errors). Never leave a field with only a free-standing error paragraph.
2. Install `@qiick/use-focus-first-invalid`. Call it with the form’s `errors`, `isProcessing: form.processing`, and an optional `rootRef` for the drawer body. Pass `summary={t('a11y.fixHighlightedFields')}`. The hook announces once (summary plus the first error message), scrolls with `behavior: 'instant'` when `prefers-reduced-motion: reduce`, and focuses the first primary control — not a FieldHelp button, not `data-invalid="false"`, not a control inside a closed `<details>` or `hidden` / `aria-hidden` ancestor.
3. **One attempt per rejected submission.** Do not also call `scheduleFocusFirstInvalidField` from `onError` when the hook is mounted. Pass `waitUntil: () => !document.querySelector('[role="alertdialog"]')` (or the product’s step-up selector) so focus runs after the dialog has closed — still a single announcement.
4. **Closed tabs and sections.** Use the error keys to open the owning panel before focus runs. If a control is unavailable, render a persistent validation summary with links to the affected controls or panels and pass its selector within the form. Inside an Inertia `<Form>` render callback, `FormValidationFocus` scopes the same behaviour to the enclosing form.
5. Merge the `a11y.fixHighlightedFields` locale key (en / it / de) when installing the item.

```tsx
useFocusFirstInvalid(form.errors, {
    rootRef: drawerBodyRef,
    summary: t('a11y.fixHighlightedFields'),
    isProcessing: form.processing,
    waitUntil: () => document.querySelector('[role="alertdialog"]') === null,
    fallbackSelector: '#source-validation-summary',
});
```

## Section actions

Use `Button variant="primary-outline"` from `@qiick/button` for secondary actions inside a form section, such as **New product** or **Review move**. Include a leading Lucide icon that conveys the action, such as `Plus` for creation. Hide decorative icons from assistive technology when the button has a text label. Use `type="button"` when the action does not submit its owning form.

Place actions tied to a field immediately below it. The row fills the field width and gives each button equal space. Stack the buttons at full width when the field is too narrow for the labels. For a pair of actions, give the field group `@container` and use `grid gap-2 @sm:grid-cols-2` for the action row.

## Footer actions

One shared component, `FormFooterActions` (`form-footer-actions`), for drawer, dialog, page and settings footers (settings wraps it in `SettingsFormActions`). Do not invent a second layout. Pass structured `auxiliaryAction` / `destructiveAction` (not raw buttons) so variants and the processing disable/spinner are enforced.

| Slot            | Placement                                        | Variant       | Rules                                                                                                                                                                                                             |
| --------------- | ------------------------------------------------ | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Primary**     | Rightmost (top of the stack on phones)           | `default`     | Exactly one. Follow the [submit label rule](theme.md#capitalisation-and-microcopy). `type="submit"` (or `form={id}` when the button sits outside the `<form>`). Enter activates it.                               |
| **Cancel**      | Immediately left of the primary (last on phones) | `outline`     | Esc equals Cancel in overlays, except one-shot secret / acknowledgment dialogs that block Esc ([api-keys.md](api-keys.md#the-secret-dialog)). Omit only on Save-only settings bars.                               |
| **Auxiliary**   | Start (left) of the footer                       | `secondary`   | Test connection, Preview, Send test email, and similar; separated from Cancel/primary. See [Test action results](#test-action-results).                                                                           |
| **Destructive** | Start of the footer                              | `destructive` | `FormFooterActions` always opens [`ConfirmDestructiveDialog`](destructive-actions.md) before calling `onClick`. Inside that confirmation the destructive control is the primary (AlertDialog), not a footer slot. |

While any footer action runs: the clicked control shows a `Spinner`, and every footer button is `disabled`. On phones the footer stacks full width (primary on top, start actions, Cancel last). Visible order and Tab order match on each viewport (the component switches DOM order at the `sm` breakpoint; CSS `order` alone is not enough). Enter activates the primary when it is `type="submit"` inside a form (or `form={id}`).

### Test action results

Auxiliary probes such as **Test connection** and **Send test email** report outside the footer button itself:

| Outcome          | Surface                                                                                                                                                                                                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Input validation | A `FieldError` beside each affected field. Set `aria-invalid`, associate the error with `aria-describedby`, and use [`useFocusFirstInvalid`](#validation-errors-and-focus-wcag-331) (or `scheduleFocusFirstInvalidField`) so the first invalid field scrolls into view and receives focus. |
| Success          | A short success toast (for example "Connection works" plus the host).                                                                                                                                                                                                                      |
| Probe failure    | A `destructive` Alert at the **top** of the drawer or dialog body, scrolled into view, in a live region (`role="alert"`).                                                                                                                                                                  |

If a field is optional for Save and required for an auxiliary action, keep its Save label and describe the auxiliary requirement in its field hint. Apply that requirement only when the user runs the auxiliary action. Missing or invalid input uses inline validation. Reserve the top alert for a failure that occurs while running the probe.

Use plain, status-keyed translations for probe failures. Say what failed and how to fix it. Keep raw output, exceptions and secrets out of the UI. While the probe runs, the Test control shows a spinner and the whole footer stays disabled.

## Unsaved changes

Core fleet flow for drawer and full-page editors. Install `@qiick/unsaved-changes-guard` (`playground` demo: unsaved-changes-guard).

| Step                           | Behaviour                                                                                                        |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Edit                           | Mount one guard around the active editor and pass the form's real `isDirty`.                                     |
| Leave while dirty              | Intercept Inertia GET navigation and the native unload prompt; show Keep editing / Discard.                      |
| Discard                        | Call `onDiscard` to reset draft values, then complete the leave.                                                 |
| Save                           | Update the dirty baseline only after the server succeeds.                                                        |
| Explicit Cancel / drawer close | Pass the leave through the render-prop `confirmLeave` (footer Cancel, Esc, header close, `onOpenChange(false)`). |

Required on every long form: drawers, multi-section create/edit pages, and settings forms with many fields or tabs. A settings page that is only a short sticky-Save singleton may omit the guard until it grows; document that exemption in the product PR. The component cannot cancel same-document back/forward history — use the app's draft recovery where browser history is part of the editing flow. Programmatic visits with callbacks must go through an explicit guarded action.

## Name → slug on create

Every create form that has both a **name** and a **slug** derives the slug from the name until the user edits the slug by hand:

1. Install `@qiick/slugify` and `@qiick/use-slug-autofill` (the hook depends on `@qiick/slugify`).
2. On name change (create only): `const suggestion = suggestSlug(name);` then set `slug` to `suggestion ?? current.slug`.
3. On slug change: `setHasEditedSlug(true)` and set the slug (optionally through `slugifyInput` while typing, `slugify` on blur).
4. When the create surface re-opens empty, call `setHasEditedSlug(false)`.

`slugify` matches Laravel `Str::slug` exactly (voku/portable-ascii `en` map, `@` → `at` with separator padding, lowercase, hyphens). The server still validates shape and uniqueness. On create, derive with `Str::slug($name)` in `prepareForValidation()` **only when the `slug` key is omitted** — an explicitly blank or invalid slug must fail validation, not be rewritten. Do not invent a second client-side slug algorithm.

Reference: externa-core `collections/collection-form-drawer.tsx`; instituta-core `brain/client-form-drawer.tsx` and `brain/product-form-drawer.tsx` (`useSlugAutofill`). ADR [0019](adr/0019-name-slug-autofill.md).

## Server side

`Store<Model>Request` / `Update<Model>Request` in `app/Http/Requests/<Area>/`; `authorize()` checks the permission (`authorizePermission(PermissionEnum::CanCreateUsers->value)`) or the policy; the controller passes `validated()` as a `*Data` DTO to an `*Action` (`standards/rules/backend.md`).

Shared settings and Access → Users drawer field contracts (`app_name`, `password_policy`, `role_ids` / `group_ids`, Profile slots) live in [settings.md](settings.md#shared-settings-field-contracts). When a payload key changes, accept the old key as a write alias and document it there.
