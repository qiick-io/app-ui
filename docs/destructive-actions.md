# Destructive actions

**Registry:** `confirm-destructive-dialog`, `alert-dialog`, `button` (`destructive`, `destructive-outline`, `destructive-ghost`).

**App-ui example:** the [destructive dialog demo](../playground/src/demos/confirm-destructive-dialog.tsx) shows how the registry component is wired. Dispatch long-running writes as jobs from the product action. Drawer, dialog and page footer placement for the destructive control is owned by [forms.md](forms.md#footer-actions); this page covers confirm vs undo.

- Use either **Undo** or confirmation for a given action, never both. Apply safely reversible, non-sensitive changes immediately and offer **Undo** in a success toast that stays open until dismissed. [Notifications](notifications.md)
- Use **ConfirmDestructiveDialog** for irreversible or sensitive destructive actions, including operations whose effects the product cannot safely restore. Require a typed name when impact is high. Undo never substitutes for confirmation or required step-up. [AI-first ergonomics](standards/ai-first-ergonomics.md), [sensitive actions](sensitive-actions.md)
- Every **confirmed** destructive action uses an `AlertDialog` (`ConfirmDestructiveDialog`): Cancel / Delete; Esc means Cancel; clicking the overlay does not dismiss. In a drawer, dialog or page footer the destructive control sits at the **start** of [`FormFooterActions`](forms.md#footer-actions) (`variant="destructive"`) and only proceeds after this confirmation; inside the confirmation itself the destructive button is the primary.
- **Irreversible** actions (force delete, delete project) pass `typedConfirmation`: the confirm button stays disabled until the user types the name.
- The typed name and any re-authentication (current password, passkey) are asked **only in this confirmation**, never inline in the form that chose the action; the server re-checks them and logs the action ([sensitive-actions.md](sensitive-actions.md)).
- Bulk delete in a selection bar uses `variant="destructive-outline"`. Use trash with Undo when the action is non-sensitive and can restore every affected record safely, respecting later edits. Use confirmation for irreversible or sensitive bulk deletion and reserve the destructive fill for the dialog's confirm.
- **Long operations** (empty trash, bulk work on many records) run as a queued job and report through a notification. Close any confirmation dialog as soon as the job is queued and leave the page responsive.
