# 0005 Fleet core schema

## Status

Accepted

## Date

2026-11-19

## Context

Users, tenancy, activity and API-key shapes already differed across products. Changes that rewrite existing tables later are expensive. The fleet needed one core schema for shapes that existing rows depend on, while leaving additive features for later.

## Decision

Public ids for users, organisations and principals are UUID v7; internal `users.id` stays bigint and is never rewritten. Per-organisation roles use Spatie Permission teams with `organisation_id` as the team key, enabled before roles exist. SSO identity lives in `user_identities(issuer, subject)` via the OIDC package, not a single `oidc_sub` column. Users never carry `organisation_id`; membership is a separate row. Activity morphs are `string(64)` with a nullable organisation column. API keys are owned by a principal so service accounts need no fake user. Settings stay scoped as `(scope, scope_id, group, key)`. In products with organisations, `principals.organisation_id` is NOT NULL unless a dedicated instance-principal decision says otherwise.

## Alternatives considered

- Bigint organisation ids with a separate public UUID: rejected; id ranges collide when databases are split or merged for residency.
- Principals holding Spatie roles through a string morph key: rejected; it forces string user ids and breaks existing public APIs.

## Consequences

Unreleased products align in their `create_` migrations. Released Externa keeps declared divergences until a planned major. Signaculum's `subject` column is the public id and the OIDC `sub` (declared divergence as the identity provider).

## Links

- Related: [0006 Core hardening](0006-core-hardening-and-migrations-freeze.md)
- Related: [0007 Shared packages](0007-shared-packages-cross-cutting.md)
