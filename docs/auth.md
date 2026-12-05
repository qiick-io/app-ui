# Auth pages and SSO

**Registry:** `setup-closed`, `invitation-flow`, `field`, `input`, `input-otp`, `button`, `checkbox`, `separator`.

**Copy from externa-core:** `pages/auth/{login,forgot-password,reset-password,two-factor-challenge,confirm-password,verify-email}.tsx`, `layouts/auth-layout.tsx` → `layouts/auth/auth-simple-layout.tsx`; 2FA and passkeys in `pages/settings/security.tsx`, `components/two-factor-setup-modal.tsx`, `components/two-factor-recovery-codes.tsx`, `hooks/use-two-factor-auth.ts`; `config/fortify.php` and `app/Providers/FortifyServiceProvider.php` (PHP, repo root).

## Local login (always on)

- Fortify from the starter kit, features: `resetPasswords()`, `emailVerification()`, `twoFactorAuthentication(['confirm' => true, 'confirmPassword' => true])`, `passkeys(['confirmPassword' => true])`.
- The login page renders, top to bottom: the SSO button (when configured), the passkey button, a `FieldSeparator` ("or continue with email"), then email, password, remember me and the submit. Errors are `FieldError` (`docs/forms.md`).
- Rate limiters in `FortifyServiceProvider`: `login` (per email + IP), `two-factor` 5/min, `passkeys` 10/min, `auth-sensitive` 5/min for password and 2FA changes.
- A local admin always works, also in SSO-only mode (break-glass).

## First-run setup

Public registration stays off. Omit `Features::registration()` from `config/fortify.php` and leave both public register routes unavailable. Provision the initial owner with the product's CLI or its single-use `<app>:setup-link`, which opens `/setup#token=…`. Render the owner form in the simple auth layout. Validate the token and consume it on the server when creation commits.

When setup is closed, return the dedicated auth page at `pages/auth/setup-closed.tsx` with an ordinary successful page response. Use `@qiick/setup-closed` inside the simple auth layout, passing the sign-in URL. The page reads “Already set up” and links to sign-in. Copy the routing behavior from Instituta. Keep invalid and expired setup tokens on the setup flow and explain how to request a new link.

## Invitations

When the product invites users, send one expiry-bound, single-use email link to the intended address. Open the acceptance page in the simple auth layout with `InvitationFlow` from `@qiick/invitation-flow`, based on Signaculum's acceptance page. An existing account signs in and proves it owns the invited address before confirming. A new account confirms the invitation, then sets a password or enrolls a passkey.

Show expired, invalid and already consumed invitations as unavailable. The verified token and intended email stay bound on the server to the acceptance and credential enrollment. An accepted new-account invitation can enter a short-lived enrollment session limited to that account, with access granted after a credential is registered. A password submission and passkey enrollment are validated on the server. Completion consumes the invitation atomically with the membership grant. Keep product account provisioning and WebAuthn routes in the product and pass their URLs into the registry component.

Product tests cover open and closed setup, disabled public registration, already signed-in and new invitees, wrong accounts, invalid or expired links, credential setup and token replay. Registry drift requires the closed setup item and checks installed invitation files.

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
