# Auth pages and SSO

**Registry:** `setup-closed`, `invitation-flow`, `manage-passkeys`, `password-input`, `field`, `input`, `input-otp`, `button`, `checkbox`, `separator`.

**Starter:** Retain the Laravel React starter kit's Fortify pages, auth layouts and two-factor components. Wire [first-owner setup](../standards/templates/product/README.md#wire-laravel) and use the OIDC integration below when required. Passkeys on Account → Security use `@qiick/manage-passkeys` (below).

## Local login (always on)

- Fortify from the starter kit, features: `resetPasswords()`, `emailVerification()`, `twoFactorAuthentication(['confirm' => true, 'confirmPassword' => true])`, `passkeys(['confirmPassword' => true])`.
- The login page renders, top to bottom: the SSO button (when configured), the passkey button, a `FieldSeparator` ("or continue with email"), then email, password, remember me and the submit. Errors are `FieldError` (`docs/forms.md`).
- Rate limiters in `FortifyServiceProvider`: `login` (per email + IP), `two-factor` 5/min, `passkeys` 10/min, `auth-sensitive` 5/min for password and 2FA changes.
- A local admin always works, also in SSO-only mode (break-glass).

## Passkeys on Account → Security

**Registry:** `manage-passkeys` (playground: `#/manage-passkeys`). ADR: [0015](adr/0015-manage-passkeys-security-section.md).

Install `@qiick/manage-passkeys` and merge the `managePasskeys.*` locale keys. The item is presentational: the product wires Fortify `@laravel/passkeys` (`usePasskeyRegister`, delete via the Passkey registration controller) and passes callbacks. Do not change WebAuthn options, user verification or step-up in the UI layer.

| Surface     | Behaviour                                                                                                       |
| ----------- | --------------------------------------------------------------------------------------------------------------- |
| Heading     | Title `managePasskeys.title`, description `managePasskeys.description` once.                                    |
| Empty       | One muted line: `managePasskeys.empty`. Never repeat the section description.                                   |
| List        | Name, optional authenticator / created / last-used; Delete opens `ConfirmDestructiveDialog`.                    |
| Register    | Always-visible name field + Add passkey on one row (stacks on small screens). No separate Register/Cancel card. |
| Unsupported | Visible status text for HTTPS vs browser (`managePasskeys.needHttps` / `unsupported`), not tooltip-only.        |

Excubia’s `resources/js/components/manage-passkeys.tsx` (before the registry extract) is the reference product wiring. Rename of an existing passkey is not offered.

## First-run setup

Public registration stays off. Omit `Features::registration()` from `config/fortify.php` and leave both public register routes unavailable. On a fresh instance, run `php artisan <app>:setup-link` and open the single-use, one-hour `/setup#token=…` link. Keep the token in the URL fragment until the browser can send it in a POST body. Keep it out of query strings, logs and flashed form input. Recheck it when provisioning and consume it only after the owner and organisation have been provisioned successfully.

| State                                                  | Page and copy                                                                                                                                                                                                                                                               |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open, no link supplied                                 | The simple auth layout uses `auth.setup.title` (“Set up [product]”) and `auth.setup.getLink` for the server command and link lifetime.                                                                                                                                      |
| Open, link being verified                              | Announce `auth.setup.checkingLink` (“Checking the setup link…”). Show the owner form after verification.                                                                                                                                                                    |
| Open, invalid or expired link                          | Show `auth.setup.invalidLink` (“This setup link is invalid or has expired.”) with the same operator instructions so a replacement link can be issued. Keep the credential form hidden.                                                                                      |
| Closed, first user already exists or setup was claimed | Return the dedicated `pages/auth/setup-closed.tsx` page with a successful page response. Use `@qiick/setup-closed` inside the simple auth layout and pass the sign-in URL. The item uses the registry keys `setupClosed.title` (“Already set up”) and `setupClosed.signIn`. |

Use the shared [fields and errors](forms.md#fields-and-errors) in this order. The English labels below are shared, with translations in the product locales. Required fields have an asterisk and the form uses `auth.setup.requiredHint`.

| Field                   | Label and copy key                                          | Server validation                                                                             |
| ----------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `organisation_name`     | Organisation name (optional), `auth.setup.organisationName` | Optional string, at most 255 characters after trimming.                                       |
| `first_name`            | First name, `common.firstName`                              | Required string, at most 255 characters.                                                      |
| `last_name`             | Last name, `common.lastName`                                | Optional string, at most 255 characters.                                                      |
| `email`                 | Email address, `common.emailAddress`                        | Required valid email address, at most 255 characters. Normalize it consistently with sign-in. |
| `password`              | Password, `common.password`                                 | Required and subject to the instance password policy.                                         |
| `password_confirmation` | Confirm password, `common.confirmPassword`                  | Required and must match the password.                                                         |

Prefill the organisation input with the server's default, such as the instance name. Use the same default for a missing, empty or whitespace-only submission. Associate the field with `auth.setup.organisationNameHint` (“You can change this later in Settings.”). Submit with `auth.setup.submit` (“Create organisation and owner”). The owner can rename the organisation in Settings. A product with a pre-provisioned installation organisation names that existing record to preserve its identity and memberships.

A released product that still offers opt-in registration until a later major (Externa until 2.0) may keep `Features::registration()` only while it documents a top-level `divergences.fortify-registration` entry in `qiick-standards.json` with `reason`, `decision` and `review_by` (`YYYY-MM-DD`). The drift check fails when registration is enabled without that entry, when the entry is incomplete or expired, or when registration is already off and the entry remains.

The [starter setup controller](../standards/templates/product/app/Http/Controllers/SetupController.php) provides the initial token and account wiring. Wire the product's organisation model and settings to complete the form contract. Product tests cover omitted and blank organisation names, a custom name, rejected tokens, and the dedicated closed page after the first successful claim.

## Invitations

Optional fleet flow for products that invite people by email (Signaculum today). Products that create users only from an admin **New user** drawer declare that choice; they do not invent a second invite UI.

| Step             | Behaviour                                                                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Invite           | An authorised admin sends one expiry-bound, single-use email link to the intended address.                                    |
| Open link        | Render `InvitationFlow` from `@qiick/invitation-flow` in the simple auth layout (`playground` demo: invitation-flow).         |
| Existing account | `state="sign-in"` → sign in, prove ownership of the invited address, then `state="accept"`.                                   |
| New account      | `state="accept"` → confirm join, then `state="credentials"` to set a password or enroll a passkey.                            |
| Unavailable      | Expired, invalid or already consumed tokens use `state="unavailable"`. Never a generic 403 page for a closed or spent invite. |

The verified token and intended email stay bound on the server to acceptance and credential enrollment. An accepted new-account invitation may open a short-lived enrollment session limited to that account; access is granted only after a credential is registered. Password and passkey submissions are validated on the server. Completion consumes the invitation atomically with the membership grant. Keep product provisioning and WebAuthn routes in the product and pass their URLs into the registry component.

Product tests cover open and closed setup, disabled public registration, already signed-in and new invitees, wrong accounts, invalid or expired links, credential setup and token replay. Registry drift requires the closed setup item and checks installed invitation files when the product adopts invites.

## New-password fields

Every field where a user chooses a new password looks and reads the same in every product: first-run setup, registration (where a product still has it), invitation, reset, the user's own change, and an admin creating or editing a user. Install `@qiick/password-input` and render:

```tsx
<PasswordInput id="password" name="password" isNewPassword required aria-invalid={…} aria-describedby={…} />
<PasswordInput id="password_confirmation" name="password_confirmation" autoComplete="new-password" required />
```

- `isNewPassword` adds `autoComplete="new-password"`, the length-only strength meter (weak below 12 characters, medium from 12, strong from 15, counted in code points like the server) and, under it, the guidance text and whether the value meets the policy minimum. The guidance, and once something is typed the policy line, are linked to the input with `aria-describedby`; the policy line is a polite live region and the meter is visual only.
- The guidance is the text of qiick/laravel-access `PasswordPolicyService::guidance()` for the product's policy, never a product's own copy. Products share it through `HandleInertiaRequests` as two top-level props, read by the component:

    ```php
    'passwordGuidance' => fn (): string => app(PasswordPolicyService::class)->guidance($policy),
    'passwordMinLength' => fn (): int => $policy->minLength(),
    ```

- NIST SP 800-63B-4 §3.1.1.2: length only, no composition rules, so the meter never rewards symbols, numbers or mixed case, and no form lists them. The meter is advice; the server's policy (`PasswordPolicyService::forAccount()`) is the only check that accepts or rejects a password.
- The confirmation field and the current-password field (sign-in, confirm password, step-up, delete account) use `PasswordInput` without `isNewPassword`, so they get the show / hide toggle only.
- An admin create or reset of another user's password may add `hasGenerateButton` with `onGenerated`; the generated password is 20 random characters.
- Secrets that are not a person's password (an OIDC client secret, a webhook secret, a bot token) are not new-password fields, even when they carry `autoComplete="new-password"` to stop autofill.

Standards drift check **F52** (`standards/scripts/check-new-password-inputs.mjs`) flags a raw `<input>` / `<Input>` with `autoComplete="new-password"` whose `name` or `id` says password, and a new-password `PasswordInput` (or a field wrapper that forwards to it, such as a setup page's `SetupField`) without `isNewPassword` that is not a confirmation. It warns until a product lists `F52` in `conventions.adopted` (enforced from 2027-03-01); an exception is a `conventions.divergences.F52` entry with `reason`, `decision` and `review_by`. It reads markup, so a field built only from a spread of props is not seen.

## Confirm identity

Use the [shared step-up dialog](sensitive-actions.md) for recent or action-bound confirmation. Offer only the methods the server allows for the live action and factor inventory. Any account with linked SSO can authenticate again at its provider, including accounts with local factors. Saved recovery codes can confirm replacement-passkey enrollment through the dedicated recovery flow. A sign-in recovery code does not confirm sensitive actions. Preserve Fortify’s named confirmation routes and response contracts when routing their submissions through the shared verifier.

## Username is not a login

- Login is **by email only**. There is **no username login**, no "username or email" field and no username route; keep Fortify's email validation and the `login` rate limiter keyed on email.
- Every product still has `users.username`: string, nullable, unique and stored lowercase, even when nothing uses it yet. It carries @mentions, the OIDC `preferred_username` claim (Signaculum) and the directory account name of LDAP users.
- A username is identity metadata, not a credential. Never accept it in a login request or show it as the local login label.

## SSO through Signaculum (optional)

Single sign-on is optional and off by default. Signaculum (`qiick-io/signaculum-core`) is the qiick OpenID Connect provider, but any standard IdP (Keycloak, Zitadel, Authentik, Entra ID) works the same way.

- **New products:** `composer require qiick/laravel-oidc` (`qiick-io/laravel-oidc`): PKCE `S256`, `id_token` validation, RP-initiated and back-channel logout, `(issuer, sub)` identities in `user_identities`, role mapping. `php artisan oidc:configure --issuer=… --client-id=…` checks the IdP and prints the URIs to register. Config `config/oidc.php`, env `OIDC_ENABLED`, `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `OIDC_BUTTON_LABEL`, `OIDC_PROVISION_USERS`, `OIDC_AUTO_LINK`, `OIDC_SSO_ONLY`; the app may override them from its settings page. Routes `GET /auth/oidc/redirect` and `/auth/oidc/callback`.
- externa-core and excubia-app still carry their own Socialite-based client (`app/Http/Controllers/Auth/OidcController.php`, `app/Auth/Oidc/GenericOidcProvider.php`, `app/Services/Auth/OidcSocialiteFactoryService.php`, `OidcUserResolverService.php`); they move to the package once it is released. Do not copy it into a new product.
- The login button: `<Button variant="outline" asChild data-test="oidc-login-button"><a href={oidc.redirect.url()}>{oidcButtonLabel}</a></Button>`, shown only when the login view gets `canUseOidc`; an SSO failure comes back as a validation error on `email`.
- Just-in-time accounts require `email_verified`, respect the domain allowlist and get the default role.
