# 0004 One OIDC client package for every product

## Status

Accepted

## Date

2026-11-18

## Context

Products that already spoke OIDC each wrapped Socialite in a small local client. Bug fixes and missing features (back-channel logout, break-glass, a proper identities table) would otherwise land three times. Official images bake `vendor` in, so SSO cannot be an optional Composer install after deploy.

## Decision

Every qiick product that speaks OIDC uses `qiick/laravel-oidc` as a hard dependency, installed and disabled by default, toggled from settings. Per-product differences go only through the package contracts (provider configuration, provisioning, role sync, break-glass, second-factor challenge). A need no contract covers is a package change, not a local fork.

## Alternatives considered

- Copy the client into each app: rejected; the same security fixes already proved they would land repeatedly.
- Optional package install: rejected; operators on the supported image path cannot add Composer packages later.

## Consequences

Products write their own tests that OIDC routes answer 404 while SSO is disabled. Stable `1.0.0` follows once several products have adopted and the contracts have held. Signaculum remains the identity provider; this package is the shared relying-party client.

## Links

- Package: [qiick-io/laravel-oidc](https://github.com/qiick-io/laravel-oidc)
- Related: [0003 Auth contract](0003-auth-contract-oidc-local-authorization.md)
