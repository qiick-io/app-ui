# Destructive actions

**Registry:** `confirm-destructive-dialog`, `alert-dialog`, `button` (`destructive`, `destructive-outline`, `destructive-ghost`).

**App-ui example:** the [destructive dialog demo](../playground/src/demos/confirm-destructive-dialog.tsx) shows how the registry component is wired. Dispatch long-running writes as jobs from the product action. Drawer, dialog and page footer placement for the destructive control is owned by [forms.md](forms.md#footer-actions); this page covers confirm vs undo.

- Apply safely reversible, non-sensitive changes immediately and offer **Undo** on the success toast. Keep the toast open until dismissed. For bulk changes, Undo must cover every affected record and respect later edits. [Notifications](notifications.md)
- Use **ConfirmDestructiveDialog** for irreversible or sensitive destructive actions, including operations whose effects the product cannot safely restore. Require a typed name when impact is high, and preserve the applicable step-up rules. [AI-first ergonomics](standards/ai-first-ergonomics.md), [sensitive actions](sensitive-actions.md)
- Every **confirmed** destructive action uses an `AlertDialog` (`ConfirmDestructiveDialog`): Cancel / Delete; Esc means Cancel; clicking the overlay does not dismiss. In a drawer, dialog or page footer the destructive control sits at the **start** of [`FormFooterActions`](forms.md#footer-actions) (`variant="destructive"`) and only proceeds after this confirmation; inside the confirmation itself the destructive button is the primary.
- **Irreversible** actions (force delete, delete project) pass `typedConfirmation`: the confirm button stays disabled until the user types the name.
- The typed name and any re-authentication (current password, passkey) are asked **only in this confirmation**, never inline in the form that chose the action; the server re-checks them and logs the action ([sensitive-actions.md](sensitive-actions.md)).
- Bulk delete in a selection bar uses `variant="destructive-outline"`; the destructive fill is for the dialog's confirm.
- **Long operations** (empty trash, bulk work on many records) run as a queued job and report through a notification; the dialog closes right away. Do not block the page with a spinner.
