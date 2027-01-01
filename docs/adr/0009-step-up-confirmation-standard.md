# 0009 Step-up confirmation standard

## Status

Accepted

## Date

2026-12-08

## Context

Sensitive account actions and protected settings needed a shared “confirm it is you” flow. Laravel's default password confirmation only asks for the password, which is too weak when malware already holds a browser session and a saved password.

## Decision

Every product uses one shared confirmation modal and begin/verify flow. Methods cascade: passkey, then authenticator code, then password, with action-specific eligibility. Passkey holders confirm passkey removal, email changes and account deletion with a user-verified passkey, password plus TOTP, or a fresh linked-provider sign-in that asserts MFA-level assurance. SSO-only users confirm by signing in again at the linked provider. A saved recovery code may be used once to enroll a replacement for a lost passkey. Staff never initiate, confirm or execute sensitive actions while impersonating. Confirmation stays fresh for at most five minutes after verification. Protected settings pages and their action routes both check freshness. Reuse applies to the same flow and exact reviewed action list, subject to the action-specific method and single-use rules. Step-up fields live only in the confirmation modal.

## Alternatives considered

- Password-only confirmation for passkey holders: rejected; a stolen session plus password could remove recovery factors.
- Reuse Laravel's three-hour password confirmation window: rejected; too long for these actions.
- Allow step-up during staff impersonation: rejected; the session represents two actors.

## Consequences

Products adopt the shared UI pattern and the same freshness window. Instituta adds a product-specific typed source-name check when raising trust to Authoritative; that detail lives in the Instituta ADR index, not here.

## Links

- UI rule: [docs/sensitive-actions.md](../sensitive-actions.md)
- Related: [0011 App UI interaction standards](0011-app-ui-interaction-standards.md)
