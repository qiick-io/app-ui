# 0015. Shared Passkeys security section

- Status: accepted
- Date: 2026-12-16
- Deciders: the maintainer
- PR: https://github.com/qiick-io/app-ui/pull/470

## Context

Account → Security Passkeys differed across products. Instituta used a card empty state that repeated the section description and a toggle “Register passkey / Cancel” form. Excubia and Signaculum already shared an always-visible name field plus “Add passkey” row and a one-line empty state. app-ui had no registry item; `docs/auth.md` only said to retain the starter kit’s passkey pieces.

Fleet rule: common UI is identical and comes from app-ui (`rule.ui.shared-app-ui`).

## Decision

Add `@qiick/manage-passkeys`: a presentational Passkeys section (title, description, one-line empty copy, list with delete via `ConfirmDestructiveDialog`, inline name + Add, visible unsupported message). Products wire Fortify `@laravel/passkeys` register/delete around it. WebAuthn options, user verification and step-up stay product/Fortify concerns and are unchanged.

## Alternatives rejected

- Keep Instituta’s card empty state and register drawer: duplicates the section subtitle and diverges from Excubia.
- Put Fortify hooks inside the registry item: would pull `@laravel/passkeys` into the registry and hide product-specific reload keys (e.g. session termination offers).
- Document-only composition without a registry item: drift would not catch forks.

## Consequences

Products install `@qiick/manage-passkeys` and `@qiick/confirm-destructive-dialog`, merge `managePasskeys.*` locales, and list `manage-passkeys` under `requiredItems`. Rename of existing passkeys is out of scope (none of the products expose it). Step-up confirmation stays on the optional step-up pattern, not this section.
