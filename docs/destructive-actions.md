# Destructive actions

**Registry:** `confirm-destructive-dialog`, `alert-dialog`, `button` (`destructive`, `destructive-outline`, `destructive-ghost`).

**App-ui example:** the [destructive dialog demo](../playground/src/demos/confirm-destructive-dialog.tsx) shows how the registry component is wired. Dispatch long-running writes as jobs from the product action. Drawer, dialog and page footer placement for the destructive control is owned by [forms.md](forms.md#footer-actions); this page covers confirm vs undo.

- Use either **Undo** or confirmation for a given action, never both. Apply safely reversible, non-sensitive changes immediately and offer **Undo** in a success toast that stays open until dismissed. [Notifications](notifications.md)
- Use **ConfirmDestructiveDialog** for irreversible or sensitive destructive actions, including operations whose effects the product cannot safely restore. Undo never substitutes for confirmation or required step-up. [AI-first ergonomics](standards/ai-first-ergonomics.md), [sensitive actions](sensitive-actions.md)
- Every **confirmed** destructive action uses an `AlertDialog` (`ConfirmDestructiveDialog`): Cancel / Delete; Esc means Cancel; clicking the overlay does not dismiss. In a drawer, dialog or page footer the destructive control sits at the **start** of [`FormFooterActions`](forms.md#footer-actions) (`variant="destructive"`) and only proceeds after this confirmation; inside the confirmation itself the destructive button is the primary.
- Identify the target by name or ID for a single record and by count for a bulk action. Describe the concrete outcome, such as moving the records to Trash or permanently deleting them.
- For permanent deletion, pass `typedConfirmation`: the record name for one record, or a short localized phrase shown alongside the affected count for bulk deletion. Match literally, including case and spaces. Enable confirm and allow Enter in the field only on an exact match. Clear the entry whenever the dialog closes.
- Keep typed confirmation and re-authentication in the dialog. The server re-checks them and logs the action ([sensitive actions](sensitive-actions.md)).
- For asynchronous confirmations, control `open`, pass `confirming` and ignore dismissal requests while the write is pending. Close on success. On failure, keep the target and a visible error available for retry or cancellation.
- Bulk delete in a selection bar uses `variant="destructive-outline"`. Use trash with Undo when the action is non-sensitive and can restore every affected record safely, respecting later edits. Use confirmation for irreversible or sensitive bulk deletion and reserve the destructive fill for the dialog's confirm.
- **Long operations** (empty trash, bulk work on many records) run as a queued job and report through a notification. Close any confirmation dialog as soon as the job is queued and leave the page responsive.
