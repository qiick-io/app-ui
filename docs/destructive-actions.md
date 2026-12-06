# Destructive actions

**Registry:** `confirm-destructive-dialog`, `alert-dialog`, `button` (`destructive`, `destructive-outline`, `destructive-ghost`).

**App-ui example:** the [destructive dialog demo](../playground/src/demos/confirm-destructive-dialog.tsx) shows how the registry component is wired. Dispatch long-running writes as jobs from the product action.

- Every destructive action confirms with an `AlertDialog` (`ConfirmDestructiveDialog`): Cancel / Delete; Esc means Cancel; clicking the overlay does not dismiss. In a drawer, dialog or page footer the destructive control sits at the **start** of [`FormFooterActions`](forms.md#footer-actions) (`variant="destructive"`) and only proceeds after this confirmation; inside the confirmation itself the destructive button is the primary.
- **Irreversible** actions (force delete, delete project) pass `typedConfirmation`: the confirm button stays disabled until the user types the name.
- Bulk delete in a selection bar uses `variant="destructive-outline"`; the destructive fill is for the dialog's confirm.
- **Long operations** (empty trash, bulk work on many records) run as a queued job and report through a notification; the dialog closes right away. Do not block the page with a spinner.
