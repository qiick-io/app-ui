# 0003 Auth contract: any OIDC provider, local authorization

## Status

Accepted

## Date

2026-11-02

## Context

Self-hosted operators may run several qiick apps and want one sign-in without one password per app. The same person can hold completely different roles in each app. Login behaviour had to be fixed before more products copied divergent patterns.

## Decision

Every qiick app implements the same auth contract: speak plain OpenID Connect with any standard provider; the provider only asserts identity (`sub`, verified email, name); roles and permissions stay in each app's database; never trust a global role claim across apps. Three login modes exist (local only, local plus SSO, SSO only), and SSO-only always keeps a break-glass path. Account linking matches by `sub` then verified email. Just-in-time provisioning is off by default. With SSO, multi-factor belongs to the provider; the app's local second-factor setting applies to local login only.

## Alternatives considered

- Hard-depend every app on Signaculum: rejected; apps must work with Keycloak, Authentik, Entra and others.
- Push roles as OIDC claims into every app: rejected; authorization must stay local per product.

## Consequences

Settings keys, routes and screens stay identical across products so configuring one teaches the others. The shared client package ([0004](0004-one-oidc-client-package.md)) carries the implementation; this ADR keeps the behavioural contract.

## Links

- Related: [0004 One OIDC client package](0004-one-oidc-client-package.md)
- Related: [0009 Step-up confirmation](0009-step-up-confirmation-standard.md)
