# Date and time pickers

Use the same editable field and calendar across browsers, with the app's locale and a stable format for forms and filters.

Use the shared `DatePicker` for dates and date-times, `TimePicker` for a time of day, and `DateRangePicker` for a connected range in one control. Native browser inputs of type `date`, `datetime-local`, `time`, `month` or `week` are forbidden in products. For a month or week, pick a date and map it to the relevant period in the product's calendar rules.

Install `@qiick/date-picker` for `DatePicker` and `TimePicker`, or `@qiick/date-range-picker` for ranges. These are core controls. Products that previously listed `date-picker` under `patterns` may remove the entry when they sync.

## Rules

- In a form, use `DatePicker` as a field with its label above the input and calendar button on the right. Pass the server's validation error as `error`. For filters, place the picker among the controls on the left of the toolbar. Give each bound its own label and use `isLabelHidden` if the toolbar already makes the labels visually redundant.
- The shared `Calendar` always renders **six week rows** (`fixedWeeks`, with outside days shown) so the popover height and placement side stay stable while navigating months. Month navigation uses the currently displayed side as the preferred placement. Radix keeps a 16 px viewport margin as the trigger moves and supplies the available space so the panel can scroll in a short viewport.
- The component is controlled. Pass `value` and update it in `onChange`, including when the form is reset. Use `YYYY-MM-DD` for dates, `YYYY-MM-DDTHH:mm` with `hasTime`, and `null` for empty. Format persisted values before passing them in. Pass `name` for an Inertia `<Form>` or ordinary form to submit the controlled value from a hidden input. An empty field submits an empty string, which Laravel's usual empty-string middleware converts to `null`. With `useForm`, connect `onChange` to `setData`.
- The picker commits valid typed edits and calendar selections. Blurring an invalid edit shows the inline error. For qiick's `noValidate` forms, check `event.currentTarget.checkValidity()` in the submit handler and proceed only when it returns true. For Inertia's `<Form>`, use `onSubmitCapture` and call both `preventDefault()` and `stopPropagation()` when invalid. Apply the same check before a programmatic submit. This surfaces the inline error and protects the previous value while a draft is invalid. Keep format, authorization, and bounds validation on the server.
- `min` and `max` are optional inclusive limits in the same wire format as `value`. The calendar disables days outside those limits. In date-time mode, calendar selection keeps the saved time when possible, starts at midnight for an empty field, and clamps it to the day's allowed time at either bound. The editable field accepts a valid Gregorian date with a four-digit year and, in date-time mode, a 24-hour time to the minute.
- For date-times, pass the signed-in user's stored IANA `timeZone` by default, or the zone selected for a maintenance window. If omitted, the calendar uses the device time zone for today. The field displays and returns the entered **wall time** unchanged. Treat the IANA zone as separate form data or obtain it from the user's profile on the server. A zone change keeps the wall time and changes its interpretation.
- For actions that schedule an instant, resolve the value and IANA zone together on the server. Reject skipped times such as `2026-03-29T02:30` in `Europe/Rome`. For a repeated time such as `2026-10-25T02:30` there, ask for an offset or apply an explicit product policy before persisting the instant. The picker's format and bounds checks operate on wall time, so either case can be typed or selected.
- `TimePicker` uses a labelled text field with `HH:mm` input and an empty string for no selection. `onChange` returns the draft as typed. Pass `name` for ordinary form submission and use `checkValidity()` before submitting draft values from a `noValidate` or programmatic form. Keep any IANA zone separate from the time of day. The range picker uses the same time fields and enables Apply only once both days and the effective times are valid. An empty start or end time keeps the range defaults of `00:00` or `23:59`.

## Standards drift

F48 checks input type attributes in product `resources/js` and Blade views. Use a static non-date type for ordinary inputs. The check accepts safe literals in bound types, including parenthesized literals and `as const` assertions. A simple type toggle such as `isVisible ? 'text' : 'password'` passes when both branches are safe. Registry drift verifies the shared `Input` primitive, and F48 checks the types passed at its call sites. The scan skips markup examples inside source strings and template literals.

If a product requires an exception, declare `conventions.divergences.F48` in `qiick-standards.json` with `reason`, `decision` and `review_by`. Name the affected controls in the reason and link to the decision. Remove the entry when the product passes the check.

## Keyboard and accessibility

Type directly in the labelled input or Tab to the calendar button and press Enter or Space. Focus moves to the selected day, today, or the first available day in the displayed month. Use arrow keys for days and weeks, Home and End for the week boundaries, and Page Up and Page Down for months. Enter or Space chooses the focused day. Escape and Close return focus to the calendar button, as do selecting and clearing a value. Clear is available in the popover, and erasing the text also clears the field. The live region announces the chosen value or that it was cleared.

In the playground, use `#/date-picker`, `#/date-picker/dark` and `#/date-picker/dark/high-contrast`. Navigate the calendar with the keyboard, verify Escape returns focus, enter a time, and try a value outside the date-time bounds. Check visible focus with high contrast enabled.

Run the Chromium geometry test against the playground to verify both pickers at the viewport edges before and after month navigation. Start the server in a separate terminal, then run the test from the repo root.

```bash
npm run dev --workspace playground -- --host 127.0.0.1 --port 45475 --strictPort
```

```bash
npm exec --yes --package=playwright@1.66.0 -- playwright install --only-shell chromium
npm exec --yes --package=playwright@1.66.0 --call 'NODE_PATH="$(dirname "$(dirname "$(command -v playwright)")")" node --test playground/tests/date-picker.browser.mjs'
```

## i18n

Merge `datePicker.*` from the registry's English, Italian and German locale files. The app translates the field label and server error. The user's locale controls the order and separators of the numeric date, its format example in the hint, the calendar labels, and the first day of the week. That locale is `appLocale()` from `@qiick/format`: the app language (`en`, `it`, `de`), refined by the first browser language with the same base, so English in a British browser types and shows 24/11/2026 and English in a US browser 11/24/2026. Lists and detail pages format with the same `appLocale()`, so a typed value, its example and every displayed date agree. The hint names the time zone the value is read in: the user's profile zone passed as `timeZone`. Time entry uses `HH:mm` in every locale.
