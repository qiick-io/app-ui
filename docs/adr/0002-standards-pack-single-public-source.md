# 0002 Standards pack is the single public source

## Status

Accepted

## Date

2026-11-08

## Context

Each qiick repository carried its own hand-copied agent instructions and architecture tests. Copies drifted, and contributors opening a public repo with an agent could not rely on one current rule set. CI also had nothing shared to fail when a copy diverged.

## Decision

The single public source of the house rules is `standards/` in this repository. A sync script writes a managed block into each repo's agent files and shared architecture tests. Repo-specific rules stay outside that block. CI fails when a synced copy differs from the pack. Rule changes land here first, then re-sync.

## Alternatives considered

- Keep private reasoning as the only full standard: rejected; public CI and agents cannot enforce what they cannot read.
- Let each repo invent its own copy: rejected; drift was already the failure mode.

## Consequences

Adoption pull requests land the pack once per repo. Drift checks keep copies aligned.

## Links

- Standards tree: [standards/](https://github.com/qiick-io/app-ui/tree/develop/standards)
- First pack sync: [app-ui#33](https://github.com/qiick-io/app-ui/pull/33)
