# Laravel Boost is the fleet agent tooling standard

Status Accepted

Date 2026-12-16

## Context

Agents need Laravel-aware MCP tools and skills in every product. Hand-curated `AGENTS.md` and `CLAUDE.md` must stay slim because the standards sync owns them.

## Decision

Every qiick product keeps `laravel/boost` `^2.10` in `require-dev` only. Commit an identical `boost.json` with `"guidelines": false` and `"mcp": true`, plus the shared skills under `.github/skills`. Keep any Boost guidelines in `docs/agents/laravel-boost.md` and link them from `AGENTS.md` in one line. Production installs and Docker builds use `--no-dev`.

## Alternatives considered

Inline Boost guidelines in `AGENTS.md` (fights the standards sync). Boost only on Instituta and Externa (agents elsewhere lack MCP tools). Boost in `require` (bloats production images).

## Consequences

`standards/rules/stack.md` and `docs/new-product.md` describe the install path. Products converge on the same committed Boost files.
