# 0006 Core hardening and migrations freeze at first stable

## Status

Accepted

## Date

2026-11-20

## Context

Schema and secret-handling choices were still soft while products headed toward first stable tags. Editing a released migration later breaks self-hosted upgrades. Soft deletes, foreign keys and secret storage needed one fleet answer before those tags.

## Decision

Until the first stable release (`vX.Y.Z` with no pre-release suffix), schema changes go into the existing `create_` migrations. After that tag, migrations are forward-only: never edit, rename or delete a released migration; expand, switch, then contract with a `contract:` comment. Secrets at rest use the application's encryption. Soft deletes stay where erasure and restore matter; public wire ids stay UUIDs. Date columns use `dateTime` for future instants and timestamps for past events, in UTC.

## Alternatives considered

- Keep editing migrations after stable: rejected; existing installs would no longer upgrade cleanly.
- Ship additive upgrade migrations during betas: rejected; betas are disposable and `migrate:fresh` is expected.

## Consequences

The reusable migrations-frozen check passes with no stable tag and fails once a stable tag exists if frozen migrations change. Product ADRs link here instead of restating the freeze.

## Links

- Related: [0005 Fleet core schema](0005-fleet-core-schema.md)
- Standards: [migrations freeze in the code rules](https://github.com/qiick-io/app-ui/blob/develop/standards/rules/code.md)
