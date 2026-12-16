# 0008 Fleet conventions

## Status

Accepted

## Date

2026-11-24

## Context

Packages and products solved the same topics in different ways: config defaults, prune commands, error shapes, event naming, repository settings and agent rules. Each difference taxed adopters, reviewers and agents.

## Decision

The fleet adopts one written convention per topic (F1 onward), synced through the standards pack. An exception is allowed only when it is written down with its reason. Automated checks run in repos that declare conventions adoption. Unwritten differences are defects.

## Alternatives considered

- Document conventions without checks: rejected; unwritten drift returned immediately.
- Force every repo green on day one: rejected; alignment is its own pull request per repo.

## Consequences

Convention text lives under `standards/rules/`. New conventions extend the same register. Repository settings, labels and agent operating rules are part of the same set.

## Links

- Conventions: [standards/rules/](https://github.com/qiick-io/app-ui/tree/develop/standards/rules)
- Related: [0002 Standards pack](0002-standards-pack-single-public-source.md)
