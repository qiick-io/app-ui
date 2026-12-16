# Sensitive actions

Use [`@qiick/step-up-dialog`](optional/step-up-confirmation.md) with the opt-in module in `qiick/laravel-access`. Sensitive actions include raising trust or granting permissions, enabling personal-data processing, deleting or revoking access, and revealing or rotating secrets.

1. Choose the action in the normal form and state its consequence near the control. Keep credentials and typed-name confirmation inside the confirmation surface.
2. Present **Confirm it’s you** with the action’s consequence and the server’s eligible methods. Offer passkey, confirmed authenticator code and usable local password in that order where eligible. **Use another method** lists the methods the server permits for that action. Strong actions require a user-verified passkey, password plus confirmed TOTP, or a fresh sign-in at the linked identity provider. A usable local password with neither an enrolled passkey nor confirmed TOTP qualifies for password changes, email changes, account deletion and first-factor enrollment, including on an account with linked SSO.
3. For account deletion, ask for the account name. When Instituta trust increases to Authoritative, ask for the source name, including during onboarding and when reviewing an MCP-requested change. Check the exact name on the server. Show the same target and change the server will apply.
4. Cancel or press Esc to abandon the action and return focus. Keep the parent form’s values, keep focus contained within the active surface, and use localized labels and errors. If launched from a drawer or dialog, replace the active overlay’s contents with confirmation and restore the form on cancellation. Use one overlay at a time.
5. Check the live permission, action, method and freshness at the server’s protected route. For actions that require their own confirmation, consume the proof atomically with the exact mutation or durable enqueue. Keep proofs out of URLs and browser history. The action’s activity log records its actor, subject and change. The confirmation audit records method and outcome. Keep credentials and proofs out of both.

Account → Security and Sessions require recent confirmation to open. Every protected action route checks the confirmation again, including Fortify 2FA, passkey and session actions. An eligible confirmation can be reused for up to five minutes where the action allows it. After expiry the action prompts again, and actions that require their own proof always open confirmation. Each action enforces its required method and any required typed name on the server.

Keep the inline current password on the change-password form where product validation requires it. Changing a password also requires the action’s confirmation. If the route returns `423`, retain the form values, refresh confirmation and ask the user to submit again.

## Blocked and recovery states

Accounts with linked SSO can confirm any action by signing in again at the provider. An authenticator code alone qualifies for recent confirmation. If no eligible method is available, keep the explanation in the dialog body with a warning (not error) tone and put the required next step in the footer as the primary button next to Cancel (for example **Set up passkey or 2FA** → Account → Security). Do not leave that action as a body text link alone. Pass `recoveryHref` (and an optional `recoveryLabel`) into `StepUpDialog` / `StepUpForm`. The provider confirmation has its own freshness and identity checks.

When a passkey is lost and no eligible alternative remains, the dedicated replacement flow can verify one saved recovery code. Its proof authorizes only enrolling the replacement passkey. A recovery code used during sign-in leaves sensitive actions blocked until a factor is restored. The product notifies the account holder of recovery and supplies a replacement code after successful recovery.

Direct API and MCP sensitive actions are denied. For supported delegated operations, the caller receives a human review link. The browser shows the exact pending request for confirmation and checks it again before applying it. Impersonated sessions cannot start, confirm or apply sensitive actions.
