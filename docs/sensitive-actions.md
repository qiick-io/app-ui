# Sensitive actions: step-up at confirmation

**Registry:** `confirm-destructive-dialog` (typed name), `alert-dialog`, `field`, `button`.

**Product reference:** app-ui has no shared step-up modal with a password or passkey field yet. Until it ships one, copy Instituta's personal-data confirmation (`instituta-core` `resources/js/components/brain/source-personal-data-section.tsx`): the switch is chosen on the page, the current password is asked inside the `AlertDialog` only when the user confirms, and the server checks it before saving. Typing the resource name uses `ConfirmDestructiveDialog` with `typedConfirmation` ([destructive-actions.md](destructive-actions.md)).

A **sensitive action** is a change that raises trust or exposure, or that cannot be taken back without harm:

- raising a trust level or a role, granting a permission;
- enabling personal data (processing, sync, export) for a record;
- deleting, revoking or force-deleting (users, sources, API keys, sessions, connected apps);
- rotating or revealing a secret (API key, webhook secret, client secret).

## The flow

1. **Choose in the normal form.** The user picks the sensitive option where it belongs (a choice card, a switch, a row action) like any other field. The form shows the consequence in plain words next to it. It shows **no** password, passkey or typed-name field.
2. **Confirm in the modal.** Submitting (or the row action) opens the confirmation modal: an `AlertDialog` with the consequence as its description and the step-up fields inside it. That means the current password or a passkey re-authentication, and when the action is destructive, typing the resource name (`typedConfirmation`). Cancel and Esc abandon the action; nothing is saved before the modal confirms.
3. **Check on the server, always.** The endpoint that performs the action re-verifies the step-up itself (`current_password` rule, a recent `password.confirm` / Fortify confirmation, or the passkey assertion) and the typed name, and refuses without it. Hiding a field in the UI is never the protection. A wrong password keeps the modal open with the error under the field (`FieldError`); the rest of the form keeps its values.
4. **Audit.** The action writes an activity log entry that names the actor, the subject and the change (`activity('<area>')->causedBy($user)->performedOn($subject)->log('<event>')`, [logging-and-audit.md](logging-and-audit.md)). It never writes the password or the secret.

```tsx
// The form keeps only the choice; the password lives in the confirmation.
<ChoiceCards value={form.data.trust_level} onChange={setTrustLevel} … />

<AlertDialog open={isConfirming} onOpenChange={setIsConfirming}>
    <AlertDialogContent>
        <AlertDialogHeader>
            <AlertDialogTitle>{t('sources.trust.confirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('sources.trust.consequence')}</AlertDialogDescription>
        </AlertDialogHeader>
        <form onSubmit={confirm}>
            <Field data-invalid={error !== undefined}>
                <FieldLabel htmlFor={passwordId}>{t('common.currentPassword')}</FieldLabel>
                <PasswordInput id={passwordId} autoComplete="current-password" … />
                <FieldError>{error}</FieldError>
            </Field>
            <AlertDialogFooter>…</AlertDialogFooter>
        </form>
    </AlertDialogContent>
</AlertDialog>
```

## What is not step-up

- The **current password on the change-password form** (Account → Security) is part of that form's own data, not a step-up for another action. It stays inline.
- A **new password** for a user (the user drawer, invitation, reset) is data the form saves, not a re-authentication.
- A whole page behind Laravel `RequirePassword` (Account → Security and Sessions, [settings.md](settings.md)) confirms on the shared confirm-password page before the page opens; the actions on that page then need no second prompt.

## Never

- A password, passkey or "type the name" field inline in a create or edit form, a wizard step or a settings form, shown because a sensitive option is selected.
- A confirmation that only the browser enforces.
- A sensitive action without an activity log entry.
