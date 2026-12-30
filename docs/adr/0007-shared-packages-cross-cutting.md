# 0007 Shared packages for cross-cutting concerns

## Status

Accepted

## Date

2026-11-19

## Context

API keys, outbound HTTP, OIDC client behaviour, MCP OAuth, authorization groups, audit and settings were being reinvented per product. Identical bugs would otherwise need identical fixes in every app.

## Decision

Cross-cutting concerns live in shared Composer packages under `qiick-io/` (`laravel-api-keys`, `laravel-outbound`, `laravel-oidc`, `laravel-mcp-oauth`, `laravel-access`, `laravel-audit`, `laravel-settings`, `laravel-http-basics`, and related). Products depend on the packages; they do not copy the implementation. Package migrations follow the same pre-stable edit / post-stable freeze rule as apps. Personal-data erasure and Client ID Metadata Documents follow the fleet erasure shape, with package dependency order respected at release.

## Alternatives considered

- Pattern pages with files to copy: rejected; security fixes already proved they would land repeatedly.
- One mega-package: rejected; release cadence and surface area differ per concern.

## Consequences

A product need that no package contract covers is a package change. Release order ships depended-on packages first. Product ADRs describe only product-specific adoption choices.

## Links

- Related: [0004 One OIDC client package](0004-one-oidc-client-package.md)
- Related: [0008 Fleet conventions](0008-fleet-conventions.md)
