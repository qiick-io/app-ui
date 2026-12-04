# qiick standards pack

One public source for the rules every qiick repo follows (Externa, Excubia, Signaculum, their packages, and this repo). Contributors never have to find or read a rulebook: the sync writes the rules into the files each agent reads by itself at its first task, and CI fails when a repo's copy drifts.

## What a repo gets

| File in the repo                                  | Read by                              | Managed                          |
| ------------------------------------------------- | ------------------------------------ | -------------------------------- |
| `AGENTS.md`                                       | Codex, Cursor, Copilot agent, …      | the `qiick-standards` block only |
| `CLAUDE.md` (`@AGENTS.md` import)                 | Claude Code                          | the `qiick-standards` block only |
| `.github/copilot-instructions.md`                 | GitHub Copilot                       | the `qiick-standards` block only |
| `.qiick/standards/<page>.md`                      | agents, when a pointer says so       | whole file                       |
| `.cursor/rules/code-craftsmanship.mdc`            | Cursor, always                       | whole file                       |
| `.cursor/rules/no-auto-release.mdc`               | Cursor, always                       | whole file                       |
| `.cursor/rules/testing.mdc`                       | Cursor, on test files                | whole file                       |
| `.cursor/rules/accessibility-and-theme.mdc`       | Cursor, on `.tsx` (UI repos)         | whole file                       |
| `.cursor/commands/code-comments.md`               | Cursor `/code-comments`              | whole file                       |
| `tests/Arch/NamingArchitectureTest.php`           | Pest, in CI (PHP repos)              | whole file                       |
| `tests/Arch/naming-architecture.php`              | the test above                       | **the repo's own**, written once |
| `tests/Conformance/*` (except `hooks.php`)        | Pest fleet conformance suite         | whole files                      |
| `tests/Conformance/hooks.php`                     | behaviour hooks for the suite        | **the repo's own**, written once |
| `app/Traits/NormalisesUserEmailTrait.php`         | the product's User model (PHP apps)  | whole file                       |
| `tests/Erasure/*` (except `fixture.php`)          | Pest erasure suite (`erasure: true`) | whole files                      |
| `tests/Erasure/fixture.php`                       | the package's stores, for E1–E14     | **the repo's own**, written once |
| `.oxlintrc.standards.json`, `.oxlintrc.i18n.json` | Oxlint (Vite+ apps)                  | whole file                       |
| `qiick-standards.eslint.js`                       | ESLint (repos not on Vite+ yet)      | whole file                       |
| `scripts/check-ui-tokens.mjs`                     | `npm run lint`, CI (UI apps)         | whole file                       |
| `scripts/ui-token-baseline.txt`                   | the check above                      | **the repo's own**, written once |
| `scripts/check-legacy-web.mjs`                    | `npm run lint:legacy`, CI            | whole file                       |
| `scripts/check-browser-origins.mjs`               | standards drift, after product build | whole file (products)            |
| `legacy-scan-baseline.json`                       | the check above                      | **the repo's own**, written once |

The rules themselves are in [`rules/`](rules): [stack](rules/stack.md) (only in repos with `"app": true`), [conventions](rules/conventions.md) (the fleet conventions F1–F14, F18 and the code conventions F25 strict Laravel, F27 public APIs, F28 UI quality, F39 OpenAPI 3.1; only in PHP repos), [repository](rules/repository.md) (settings, labels, project and agent rules, governance files, REUSE licensing, reviews and docs, periodic cross-review; F15–F17, F43–F46), [security, data and operations](rules/operations.md) (security policy, secrets runbook, expand / contract, backup and restore drill, signed release tags, supply chain, observability with Excubia, privacy, runbooks, build provenance, GDPR export, CRA, AI Act and accessibility statements, CVEs, OWASP API and CWE traceability; F19–F24, F26, F29–F34, F36–F38, F40–F42), [code](rules/code.md) (casing, full-word names, boolean prefixes, role suffixes, the five layers, PHPDoc / JSDoc, contracts and refactoring guardrails), [graphify](rules/graphify.md) (query the local knowledge graph first; `graphify-out/` never in git), [backend](rules/backend.md) (requests, permissions and policies, API, security, logging, realtime, AI, health; only in PHP repos), [erasure](rules/erasure.md) (the same-shape package eraser, the E1–E14 package suite and the resumable product orchestrator; only in PHP repos), [users](rules/users.md) (the security-relevant shape of every product's `users` table, the case-insensitive email and its model trait; only in PHP repos), [dependency register](rules/dependencies.md) (runtime Composer dependencies and an exit plan; only in repos with `"package": true`), [testing](rules/testing.md), [git](rules/git.md) (English, Conventional Commits, branches, squash), [releases](rules/release.md) (nothing ships without the maintainer), [automated checks](rules/checks.md) (knip, `noUnused*`, strict models, the PHPStan level floor, the coverage, Larastan, i18n and legacy web platform ratchets), [UI](rules/ui.md) (the app-ui rules, only in repos with a `uiPreset`) and [self-hosted distribution](rules/distribution.md) (only in repos with `"app": true`).

## Core and details

`AGENTS.md` is loaded on every turn, so the block carries only what every task needs. A rule page splits at a `<!-- qiick-standards:detail when: … -->` line: above it, the **core** goes into the block; below it, the **details** stay in `.qiick/standards/<page>.md` (the whole page), and the block ends the page with a pointer: "**Details:** `.qiick/standards/code.md`. Read it before creating or renaming a file, class, …". Write the `when:` text as the tasks that need the details, one per distinct case; put a rule in the core when every task in that area needs it, and in the details when only some do. A page without the marker is in the block whole.

## What CI enforces

The reusable [`drift-check.yml`](../.github/workflows/drift-check.yml) with `standards: true` runs `scripts/sync-standards.mjs --check` from the app-ui ref pinned in the repo's `qiick-standards.json`. It fails when:

- a managed file differs, or a managed block in `AGENTS.md` / `CLAUDE.md` / `.github/copilot-instructions.md` differs or is missing;
- a file or directory under `frontendRoots` is not kebab-case;
- `.gitignore` does not ignore `graphify-out/`, a `graphify-out/` path is tracked, or `.gitattributes` contains `merge=graphify` (local graph and hook only; never committed);
- `patterns` names an optional pattern that does not exist, or a pattern with variants without one of them;
- a repo with `"package": true` is missing `docs/dependencies.md`, or a runtime dependency in `composer.json` `require` is missing from its `Dependency` table column.

With `registry: true` (the default; apps with the `@qiick` registry), it runs `scripts/check-drift.mjs` from the registry tag pinned in `components.json`. Fidelity of what the app installed, file by file, against `app-ui.overrides.json`:

- a file of an installed item differs from the registry, or is missing, and the overrides do not list it with a reason;
- an override is no longer needed (the file matches again) or is not a file of an installed item.

Coverage of what the app must install, item by item, against `requiredItems` and `divergences` in `qiick-standards.json`. Without it, an app that builds its own screen instead of installing the item stays green, which is how four API key screens grew:

- a required item is not installed and has no divergence;
- a divergence's item is installed (stale: remove it), is not in `requiredItems`, or has no reason.

The repo's own CI runs the rest, each one a step in its workflow:

| Check                                                                                                                                      | Command                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Architecture test (suffixes, readonly DTOs, `strict_types`, no `dd` / `env()` / `DB` in controllers)                                       | Pest (`tests/Arch`)                                                                                                                                                                                                                                                                                                            |
| Fleet conformance (schema / behaviour / config / file; PG+MySQL)                                                                           | Pest (`tests/Conformance`, `--group=conformance`), reusable [`conformance.yml`](../.github/workflows/conformance.yml); catalogue [`CONFORMANCE.md`](CONFORMANCE.md)                                                                                                                                                            |
| Dead code: unused files, exports, dependencies                                                                                             | `npx knip`                                                                                                                                                                                                                                                                                                                     |
| Unused locals and parameters                                                                                                               | `tsc --noEmit` with `noUnusedLocals` / `noUnusedParameters`                                                                                                                                                                                                                                                                    |
| Lazy loading, discarded or missing attributes                                                                                              | the test suite, with `Model::shouldBeStrict(! app()->isProduction())` in `AppServiceProvider`                                                                                                                                                                                                                                  |
| PHPStan level floor (8 in apps, `max` in packages), baseline only shrinks                                                                  | `node scripts/qiick-ratchet.mjs phpstan --min-level 8`, in [`php-quality.yml`](../.github/workflows/php-quality.yml) (reusable)                                                                                                                                                                                                |
| Line coverage never below the floor (apps) or the fixed minimum (packages)                                                                 | `node scripts/qiick-ratchet.mjs coverage --clover <report>`, in [`php-quality.yml`](../.github/workflows/php-quality.yml) (reusable)                                                                                                                                                                                           |
| Restricted imports, `navigator.clipboard`, single-letter names, file and function size (Vite+ apps)                                        | `oxlint -c .oxlintrc.standards.json -f json resources/js` piped into `node scripts/qiick-ratchet.mjs lint --rule eslint/no-restricted-imports,eslint/no-restricted-properties,eslint/id-length,eslint/max-lines,eslint/max-lines-per-function --baseline qiick-lint-baseline.json`                                             |
| The same plus boolean prefixes (repos still on ESLint)                                                                                     | `QIICK_RATCHET=1 eslint … --format json` piped into `node scripts/qiick-ratchet.mjs lint --rule no-restricted-imports,no-restricted-properties,@typescript-eslint/naming-convention,id-length,max-lines,max-lines-per-function --baseline qiick-lint-baseline.json`                                                            |
| No new legacy web platform pattern                                                                                                         | `node scripts/check-legacy-web.mjs <frontend roots>`, ratcheted against `legacy-scan-baseline.json`                                                                                                                                                                                                                            |
| No new hard-coded JSX text                                                                                                                 | lint JSON report piped into `node scripts/qiick-ratchet.mjs lint --rule i18next/no-literal-string --baseline i18n-literal-baseline.json`                                                                                                                                                                                       |
| Conventional Commit PR titles                                                                                                              | [`pr-title.yml`](../.github/workflows/pr-title.yml) (reusable)                                                                                                                                                                                                                                                                 |
| Theme tokens, theme contrast, axe smoke (UI apps)                                                                                          | [`ui-quality.yml`](../.github/workflows/ui-quality.yml) (reusable; `scripts/check-ui-tokens.mjs` is synced)                                                                                                                                                                                                                    |
| Package migrations freeze at the first RC or stable tag; product migrations freeze at stable; expand / contract applies after stable (F21) | [`migrations-frozen.yml`](../.github/workflows/migrations-frozen.yml) (reusable; `standards/scripts/check-expand-contract.mjs`)                                                                                                                                                                                                |
| Self-hosted install and upgrade (apps)                                                                                                     | [`app-distribution-smoke.yml`](../.github/workflows/app-distribution-smoke.yml)                                                                                                                                                                                                                                                |
| Package Laravel / PHP matrix matches the shared one (`"package": true`)                                                                    | [`package-matrix.yml`](../.github/workflows/package-matrix.yml) + `standards/scripts/check-package-matrix.mjs` (via standards drift); docs [`docs/package-matrix.md`](../docs/package-matrix.md)                                                                                                                               |
| Fleet conventions F1–F46 (repos with a `conventions` object; F35 is the upgrade clear-first config-cache workflow)                         | `standards/scripts/check-conventions.mjs` (via standards drift; `--all` lists what a repo would have to fix); rules [`rules/conventions.md`](rules/conventions.md) and [`rules/operations.md`](rules/operations.md), error code registry [`error-codes.json`](error-codes.json); upgrade helper [`php/upgrade/`](php/upgrade/) |
| Fleet security F31–F33                                                                                                                     | `standards/scripts/check-fleet-security.mjs` via `fleet-security-check.yml` and the `fleetSecurity` drift option. See [operations rules](rules/operations.md#f31-security-discovery).                                                                                                                                          |
| Release SBOM, source archive, SLSA provenance and SBOM attestation, verified before upload (F33, F36)                                      | [`release-sbom.yml`](../.github/workflows/release-sbom.yml) (reusable, on `release: published`; the caller grants `id-token` and `attestations: write`)                                                                                                                                                                        |
| REUSE / SPDX licensing (F44)                                                                                                               | [`reuse.yml`](../.github/workflows/reuse.yml) (reusable; check `reuse / lint`)                                                                                                                                                                                                                                                 |
| Signed release tags (F23)                                                                                                                  | [`signed-tag.yml`](../.github/workflows/signed-tag.yml) (reusable, on tag push; check `signed-tag / verified`)                                                                                                                                                                                                                 |
| Repository settings, labels, project, private vulnerability reporting, advisory CVE IDs (F15, F16, F19, F41)                               | `node scripts/check-repo-settings.mjs [<repo> …]` in app-ui (reads `gh api`; `--fix-labels` creates the fleet labels); standard [`repo-settings.json`](repo-settings.json)                                                                                                                                                     |

`i18next/no-literal-string` runs with `{ "mode": "jsx-text-only" }`: JSX text, never attributes. Vite+ apps load `eslint-plugin-i18next` as an Oxlint JS plugin (`.oxlintrc.i18n.json`); repos still on ESLint load it with the rule off and turn it on from the ratchet command (`--rule`).

What CI cannot check (full-word names, docblocks, thin controllers beyond the `DB` rule, the release rules) is in the agent files, so every agent reads it before its first change.

## Repo-specific rules

The check skips everything that is the repo's own:

- text outside the `qiick-standards` block in `AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md` (repo rules, quality-gate commands, Laravel Boost's `<laravel-boost-guidelines>` block). Put repo rules in `AGENTS.md`, below the block: every agent reads it;
- other `.cursor/rules/*.mdc` files (`graphify.mdc`, `stay-in-externa-workspace.mdc`, …);
- `tests/Arch/naming-architecture.php`: the root namespace, the scaffolding each rule skips (with a reason per entry) and extra role suffixes of the repo;
- other test files in `tests/Arch/` for repo-only architecture rules.

## Adopting it in a repo

A new product: [`docs/new-product.md`](../docs/new-product.md) and `scripts/new-product.mjs` do all of this in one step. An existing repo:

1. Add `qiick-standards.json` at the repo root:

    ```json
    {
        "ref": "vX.Y.Z",
        "uiPreset": "Blue",
        "php": true,
        "frontendRoots": ["resources/js"],
        "oxlint": true,
        "app": true,
        "package": true
    }
    ```

    `ref` is the app-ui tag (or branch) CI checks against; omit `uiPreset` in repos without a UI; `oxlint: true` writes the Oxlint configs for Vite+ apps (the default; add the `lint:standards` and `lint:i18n` scripts as excubia-app has them); `eslint: true` writes `qiick-standards.eslint.js` for repos still on ESLint until they move to Vite+ (add `qiickStandards(['resources/js/**/*.{ts,tsx}'])` and `...qiickRatchetedRules(['resources/js/**/*.{ts,tsx}'])` to `eslint.config.js`, then write the first `qiick-lint-baseline.json` with the ratchet's `--update`); `app: true` adds the self-hosted distribution rules (apps, not Composer packages); `package: true` marks a Composer package, requires CI to consume the shared Laravel / PHP matrix ([`docs/package-matrix.md`](../docs/package-matrix.md)), and adds the dependency-register rule and creates `docs/dependencies.md` from the template; `conventions` opts into fleet convention checks with `conventions.divergences` for documented exceptions; `patterns` lists the optional UI patterns the app adopts (`"name"` or `"name:variant"`, from [`patterns.json`](patterns.json); see [`docs/optional/`](../docs/optional/README.md)), and the agent files name them; `requiredItems` lists the `@qiick` registry items the product must install and `divergences` maps each one it leaves out on purpose to the reason (`{ "api-key-form": "Keys are issued per tenant (#171)" }`), both read by the drift check, not by the sync.

2. Sync from an app-ui checkout at that ref:

    ```bash
    node ../app-ui/scripts/sync-standards.mjs --target .
    ```

3. Fill `tests/Arch/naming-architecture.php`, move repo rules below the block in `AGENTS.md`, and call the check in CI:

    Pin every `uses:` by commit SHA with the tag in a comment (`qiick-io/app-ui/.github/workflows/drift-check.yml@<sha> # vX.Y.Z`, convention F15); the examples show the tag for readability.

    ```yaml
    jobs:
        app-ui-drift:
            uses: qiick-io/app-ui/.github/workflows/drift-check.yml@vX.Y.Z
            with:
                standards: true
                registry: false # repos without the @qiick UI registry
        pr-title:
            if: github.event_name == 'pull_request'
            uses: qiick-io/app-ui/.github/workflows/pr-title.yml@vX.Y.Z
        php-quality: # PHP repos; packages add phpstan-min-level: max, coverage-thresholds and build-command: ''
            uses: qiick-io/app-ui/.github/workflows/php-quality.yml@vX.Y.Z
        ui-quality: # repos with a uiPreset
            uses: qiick-io/app-ui/.github/workflows/ui-quality.yml@vX.Y.Z
            with:
                axe-test: tests/Browser/A11ySmokeBrowserTest.php
        migrations-frozen: # PHP apps and packages with migrations
            uses: qiick-io/app-ui/.github/workflows/migrations-frozen.yml@vX.Y.Z
        distribution-smoke: # apps only
            uses: qiick-io/app-ui/.github/workflows/app-distribution-smoke.yml@vX.Y.Z
            with:
                package: qiick/externa-core
                command: externa
    ```

To upgrade, bump `ref`, run the sync again and commit the result.

## Laravel Boost

`php artisan boost:install` / `boost:update` rewrite only their `<laravel-boost-guidelines>` block in `AGENTS.md` / `CLAUDE.md`, so they coexist with the pack. Where Boost's guidelines disagree (Boost says comment only complex logic), the qiick standard wins: it says so in its Documentation section.

## Changing a rule

Edit `standards/` in app-ui only, run `npm run standards:sync` (this repo follows the pack too) and `npm test`, and open a PR. After the release, each repo bumps its `ref` and re-syncs.
