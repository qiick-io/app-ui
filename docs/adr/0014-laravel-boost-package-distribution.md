# 0014 Ship Laravel Boost guidance in Composer packages

## Status

Accepted

## Date

2026-12-16

## Context

Applications choose their coding agent. Agents need installation instructions and safe usage rules for the version of each Laravel package the application uses.

## Decision

Publish a concise package guideline and skills for repeatable tasks in each Laravel package's Composer dist. Check the guidance against the package README and public API. Boost users run `php artisan boost:install` and select the direct dependency when prompted.

## Alternatives considered

- Copy all guidance into the applications. Each copy can drift from the installed package version.
- Require Boost from the package. This adds a dependency for adopters that use other tooling.

## Consequences

Maintain the assets alongside each package's public docs. Reviewers verify the exported files using the archive check in the distribution standard.

## Links

- [Distribution standard](../../standards/rules/distribution.md#laravel-composer-packages)
- [Laravel Settings pilot](https://github.com/qiick-io/laravel-settings/pull/78)
- [Package distribution pull request](https://github.com/qiick-io/app-ui/pull/468)
