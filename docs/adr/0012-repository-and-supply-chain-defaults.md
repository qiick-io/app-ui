# 0012 Repository and supply-chain defaults

## Status

Accepted

## Date

2026-11-10

## Context

Public qiick repositories disagreed on dependency update bots, package registry visibility, merge autonomy, frontend toolchain and post-merge branch cleanup. Operators and agents needed one answer per topic.

## Decision

Dependabot covers Composer, npm and GitHub Actions on a weekly cadence with grouped minor and patch updates; major bumps still land in a planned release pull request. GHCR packages for self-hosted apps are public so `docker pull` works without a registry login. `develop` and `main` share the same required checks, require pull requests, and include admins; feature branches are squash-merged into `develop`, and `main` takes merge commits for releases. Vite+ is the frontend toolchain for apps that use Vite. Branches are deleted after merge.

## Alternatives considered

- Private GHCR images for public apps: rejected; anonymous pulls for the documented Docker install would fail.
- Different required checks on `develop` and `main`: rejected; a check that only exists on one branch confuses protection.
- Downgrade apps from Vite+ to plain Vite with ESLint and Prettier: rejected; the official starter kit already ships Vite+.

## Consequences

Repository settings are checked by the shared settings script. Product CI calls the same reusable workflows with stable job ids. Supply-chain audits (`composer audit`, `npm audit`) run on pull requests and on the nightly run.

## Links

- Related: [0008 Fleet conventions](0008-fleet-conventions.md)
- Related: [0002 Standards pack](0002-standards-pack-single-public-source.md)
