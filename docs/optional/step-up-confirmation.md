# Step-up identity confirmation

**Use when:** a product adopts the shared server-side policy for Security, Sessions or another [sensitive action](../sensitive-actions.md).

**Registry:** `step-up-dialog`. **Playground:** `#/step-up-dialog`.

Use `StepUpDialog` to open a standalone confirmation. Pass a localized consequence, a stable transport, and the typed name when required. For an existing drawer or dialog, show `StepUpForm` in the same surface, move focus into confirmation and restore it to the initiating control on cancellation. Keep the parent draft in its owner and render the confirmation form outside the parent HTML form.

When the server offers one eligible method, the dialog shows that method directly. When it offers several, the same dialog lists them as radio cards (icon, label and a one-line hint) and preselects the strongest (passkey, then password with authenticator or a linked provider, then authenticator code, then password or a recovery code). Choosing password or password with authenticator reveals those fields inline. Passkey needs no field. Footer actions follow `FormFooterActions`: Cancel and one primary **Continue**, which runs the selected method. Arrow keys move the radio selection; Enter submits. Presentation never adds or removes a method the server did not return.

Supply a transport using the product’s first-party browser routes, session and CSRF handling. Keep the opaque context reference in the transport closure. `methods` calls begin without a method and passes `can_use_passkey`. `begin` selects the method and obtains a fresh attempt. `verify` submits that attempt with the credential fields. The component asks the browser for a passkey only after the user activates confirmation and the server returns options. For a linked provider, the transport follows the returned redirect. Restore a pending draft from server-held context on return and prompt the user to submit the exact action again.

Map denial, throttling, session expiry, attempt expiry and invalid credentials to the dialog’s localized states. When no eligible method is available, pass `recoveryHref` (Account → Security or the product’s recovery URL) and an optional `recoveryLabel`; the dialog shows a warning-toned explanation and a primary footer button next to Cancel, never a body text link alone. When the session ends, the dialog directs the user to sign in again. A failed method lookup offers Retry. A failed verification can retry with a new attempt. A later `423` remounts the dialog with `expired` and retains the parent draft. When confirmation returns a proof, keep it in memory only until sending it with the protected request. Avoid retrying the mutation on modal cancellation.

Merge `stepUp.*` and `confirmDestructive.typeToConfirm` in English, Italian and German. Test Tab, Shift+Tab, Esc, return focus, typed-name matching and preservation of the draft after cancellation.
