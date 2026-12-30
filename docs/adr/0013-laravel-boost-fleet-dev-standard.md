# Laravel Boost is the fleet agent tooling standard

Status Accepted

Date 2026-12-16

[Implementation pull request](https://github.com/qiick-io/app-ui/pull/467)

## Context

Agents need Laravel-aware MCP tools and skills in every product. Hand-curated `AGENTS.md` and `CLAUDE.md` must stay slim because the standards sync owns them.

## Decision

Every qiick product keeps `laravel/boost` `^2.10` in `require-dev` only. Commit an identical `boost.json` (template `standards/templates/boost.json`) with `"guidelines": false` and `"mcp": true`, and the same nine skill names under `.github/skills`. Keep any Boost guidelines in `docs/agents/laravel-boost.md` and link them from `AGENTS.md` in one line. Operator `composer create-project`, deploy installs and code-only rollbacks use `--no-dev`; Docker builds keep `composer install --no-dev`.

## Alternatives considered

Inline Boost guidelines in `AGENTS.md` (fights the standards sync). Boost only on Instituta and Externa (agents elsewhere lack MCP tools). Boost in `require` (bloats production images). Letting `boost:install --skills` rediscover package-specific skills into the shared Copilot tree (breaks the identical fleet subset).

## Consequences

`standards/rules/stack.md` and `docs/new-product.md` describe the install path. Products converge on the same committed Boost files. MCP refreshes with `boost:install --mcp`; Composer hooks that call Boost pass `--ignore-skills`.
