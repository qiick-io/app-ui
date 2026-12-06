# Destructive actions

**Registry:** `confirm-destructive-dialog`, `alert-dialog`, `button` (`destructive`, `destructive-outline`, `destructive-ghost`), `form-footer-actions`.

**App-ui example:** the [destructive dialog demo](../playground/src/demos/confirm-destructive-dialog.tsx) shows how the registry component is wired. Dispatch long-running writes as jobs from the product action. Drawer, dialog and page footer layout (including where the destructive control sits) belongs to [forms.md](forms.md#footer-actions) / #408 — this page owns confirm vs undo only.

- Soft-delete or other **easily reversible** changes may commit immediately and offer **Undo** on the success toast (the toast stays open until dismissed; see [notifications.md](notifications.md)). That Undo exception never replaces a confirm dialog for hard-to-reverse work, and it does not move the destructive control in a form footer: footers stay confirm-first as in #408.
- Anything hard to reverse, bulk, security-sensitive, or irreversible uses **ConfirmDestructiveDialog** (typed name when high impact). Never both confirm and undo for the same action.
- Every confirmed destructive action uses an `AlertDialog` (`ConfirmDestructiveDialog`): Cancel / Delete; Esc means Cancel; clicking the overlay does not dismiss. In a drawer, dialog or page footer the destructive control sits at the **start** of `FormFooterActions` (`variant="destructive"`) and only proceeds after this confirmation; inside the confirmation itself the destructive button is the primary.
- **Irreversible** actions (force delete, delete project) pass `typedConfirmation`: the confirm button stays disabled until the user types the name.
- Bulk delete in a selection bar uses `variant="destructive-outline"`; the destructive fill is for the dialog's confirm.
- **Long operations** (empty trash, bulk work on many records) run as a queued job and report through a notification; the dialog closes right away. Do not block the page with a spinner.
