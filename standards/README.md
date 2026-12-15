# qiick standards pack

One public source for the rules every qiick repo follows. The sync writes a short entry point that agents load at the start of each task and full topic pages that they read as needed. CI fails when a managed copy drifts.

[AI-first ergonomics](../docs/standards/ai-first-ergonomics.md) defines the product checklist for delegated setup, configuration and ongoing work.

## What a repo gets

| File in the repo                                  | Read by                              | Managed                          |
| ------------------------------------------------- | ------------------------------------ | -------------------------------- |
| `AGENTS.md`                                       | Codex, Cursor, Copilot agent, …      | the `qiick-standards` block only |
| `CLAUDE.md` (`@AGENTS.md` import)                 | Claude Code                          | the `qiick-standards` block only |
| `.github/copilot-instructions.md`                 | GitHub Copilot                       | the `qiick-standards` block only |
| `docs/agents/<topic>.md`                          | agents, when a pointer says so       | generated topics in full         |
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

## AGENTS.md template

Keep the complete root file under **10,000 UTF-8 bytes**. CI warns at 10,000 bytes and fails above **16,000 UTF-8 bytes**. The limit covers the generated block, the repository section, and any other text in the file.

1. The sync renders the shared block from [`agents.md`](agents.md), adds the product stack where applicable, and lists the required reading for that repo. Keep short inline rules for everyday code and tests, Git, security, database safety, operations, releases and stack. Link to the full rule pages for procedures and convention tables.
2. Keep the complete shared rules in `standards/rules/<topic>.md`. Each applicable page is synced in full to `docs/agents/<topic>.md`. Its `<!-- qiick-standards:detail when: … -->` marker describes the tasks that require reading the **whole** page.
3. Below the block, give a short description of the repo, its stack, the focused test command and the full local quality gate. Keep any always-needed repo-specific operational rules or stricter safeguards there. Move task-specific instructions into repo-owned `docs/agents/<topic>.md` pages with names distinct from the generated pages.
4. Link each repo-owned page with one task trigger, such as `Read [docs/agents/oidc.md](docs/agents/oidc.md) before touching discovery, the token endpoint, or logout.` Use repository-relative Markdown links to `docs/agents/` so the checker can verify that the files exist.

For an existing repo, replace the shared block by syncing, then move the detail out of the repo-owned section. Keep every rule and remove repeated wording. Update references to `.qiick/standards/` and remove the old generated pages once their replacements are in place. The sync preserves repo-owned text and leaves legacy files for the adoption PR to review.

## What CI enforces

The reusable [`drift-check.yml`](../.github/workflows/drift-check.yml) with `standards: true` runs `scripts/sync-standards.mjs --check` from the app-ui ref pinned in the repo's `qiick-standards.json`. It fails when:

- a managed file differs, or a managed block in `AGENTS.md` / `CLAUDE.md` / `.github/copilot-instructions.md` differs or is missing;
- `AGENTS.md` exceeds 16,000 bytes, a linked topic under `docs/agents/` is missing or empty, a managed agent file contains an inline Boost block, or an existing `boost.json` lacks the literal `"guidelines": false`;
- a file or directory under `frontendRoots` is not kebab-case;
- `.gitignore` does not ignore `graphify-out/`, a `graphify-out/` path is tracked, or `.gitattributes` contains `merge=graphify` (local graph and hook only; never committed);
- `patterns` names an optional pattern that does not exist, or a pattern with variants without one of them;
- a repo with `"package": true` is missing `docs/dependencies.md`, or a runtime dependency in `composer.json` `require` is missing from its `Dependency` table column.

### Fleet dependency baseline

The [baseline](dependency-baseline.json) has separate `app` and `package` profiles. The same pinned standards check runs it offline in **REPORT** mode. Each warning identifies the path, dependency, expected section and range or lock policy, and the actual declaration or resolution. Pin the consumer to a released app-ui standards ref to pick up the report. The dependency register and package matrix checks keep their existing enforcement.

Rows without a `capability` apply to every repo of that profile. Capability rows apply to existing direct consumers, including optional native npm packages. Application rows compare the canonical manifest range and the stable lock line. `initialLock` records the first alignment target and is the default lock floor. A row can specify a separate `lockMinimum`. Compatible security releases on the approved line can move ahead of the first target. The coordinated Vite alias and its override use the same exact target. The check compares npm lock root sections to the manifest and leaves resolution and platform installs to Composer and npm in CI.

Reviewed exceptions use `reason`, `decision` and `review_by` in YYYY-MM-DD. The baseline records the Externa toolchain exception and the existing observability adoption decisions. Every product needs `qiick/excubia-core` in `require`. If it is absent, a current recorded F26 divergence gives a `planned adoption` warning with the decision and review date. The report still checks the version and section whenever the package is declared. [F26 observability rule](rules/operations.md#f26-observability-with-excubia)

Repo-specific dependency exceptions go under `dependencyBaseline.divergences` in `qiick-standards.json`, keyed by `composer:<name>`, `npm:<name>` or `node`. Expired or incomplete exceptions appear as warnings alongside the underlying drift. Revisit these decisions as the alignment PRs land before making the report blocking.

Use the [Dependabot template](templates/dependabot.yml) for weekly minor and patch groups. Review beta `0.x` releases and temporary Composer refs individually. Coordinate Vite+, its alias and override, and platform-native pairs in one change, with clean Linux and Windows installs. Give an independently versioned SDK its own Dependabot directory and toolchain policy. During a release freeze, a version-update allowlist or `open-pull-requests-limit: 0` can narrow automation while security alerts, security updates, and F24 audits continue. Version groups alone leave majors eligible for individual PRs. The template's major ignores apply to version updates on `develop`. Security PRs target the default branch and follow its policy. Port fixes between maintained branches through normal PRs. [Dependabot options](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference)

### Registry drift

With `registry: true` (the default; apps with the `@qiick` registry), it runs `scripts/check-drift.mjs` from the registry tag pinned in `components.json`. Fidelity of what the app installed, file by file, against `app-ui.overrides.json`:

- a file of an installed item differs from the registry, or is missing, and the overrides do not list it with a reason;
- an override is no longer needed (the file matches again) or is not a file of an installed item.

Coverage of what the app must install, item by item, against `requiredItems` and `divergences` in `qiick-standards.json`. Without it, an app that builds its own screen instead of installing the item stays green, which is how four API key screens grew:

- a required item is not installed and has no divergence;
- a divergence's item is installed (stale: remove it), is not in `requiredItems`, or has no reason.

The repo's own CI runs the rest, each one a step in its workflow:

| Check                                                                                                                                                                                                                | Command                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Architecture test (suffixes, readonly DTOs, `strict_types`, no `dd` / `env()` / `DB` in controllers)                                                                                                                 | Pest (`tests/Arch`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Fleet conformance (schema / behaviour / config / file; PG+MySQL)                                                                                                                                                     | Pest (`tests/Conformance`, `--group=conformance`), reusable [`conformance.yml`](../.github/workflows/conformance.yml); catalogue [`CONFORMANCE.md`](CONFORMANCE.md)                                                                                                                                                                                                                                                                                                                                                                                               |
| Dead code: unused files, exports, dependencies                                                                                                                                                                       | `npx knip`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Unused locals and parameters                                                                                                                                                                                         | `tsc --noEmit` with `noUnusedLocals` / `noUnusedParameters`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Lazy loading, discarded or missing attributes                                                                                                                                                                        | the test suite, with `Model::shouldBeStrict(! app()->isProduction())` in `AppServiceProvider`                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| PHPStan level floor (8 in apps, `max` in packages), baseline only shrinks                                                                                                                                            | `node scripts/qiick-ratchet.mjs phpstan --min-level 8`, in [`php-quality.yml`](../.github/workflows/php-quality.yml) (reusable)                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Line coverage never below the floor (apps) or the fixed minimum (packages)                                                                                                                                           | `node scripts/qiick-ratchet.mjs coverage --clover <report>`, in [`php-quality.yml`](../.github/workflows/php-quality.yml) (reusable)                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Restricted imports, `navigator.clipboard`, single-letter names, file and function size (Vite+ apps)                                                                                                                  | `oxlint -c .oxlintrc.standards.json -f json resources/js` piped into `node scripts/qiick-ratchet.mjs lint --rule eslint/no-restricted-imports,eslint/no-restricted-properties,eslint/id-length,eslint/max-lines,eslint/max-lines-per-function --baseline qiick-lint-baseline.json`                                                                                                                                                                                                                                                                                |
| The same plus boolean prefixes (repos still on ESLint)                                                                                                                                                               | `QIICK_RATCHET=1 eslint … --format json` piped into `node scripts/qiick-ratchet.mjs lint --rule no-restricted-imports,no-restricted-properties,@typescript-eslint/naming-convention,id-length,max-lines,max-lines-per-function --baseline qiick-lint-baseline.json`                                                                                                                                                                                                                                                                                               |
| No new legacy web platform pattern                                                                                                                                                                                   | `node scripts/check-legacy-web.mjs <frontend roots>`, ratcheted against `legacy-scan-baseline.json`                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| No new hard-coded JSX text                                                                                                                                                                                           | lint JSON report piped into `node scripts/qiick-ratchet.mjs lint --rule i18next/no-literal-string --baseline i18n-literal-baseline.json`                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Conventional Commit PR titles                                                                                                                                                                                        | [`pr-title.yml`](../.github/workflows/pr-title.yml) (reusable)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Theme tokens, theme contrast, axe smoke (UI apps)                                                                                                                                                                    | [`ui-quality.yml`](../.github/workflows/ui-quality.yml) (reusable; `scripts/check-ui-tokens.mjs` is synced)                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Package migrations freeze at the first RC or stable tag; product migrations freeze at stable; expand / contract applies after stable (F21)                                                                           | [`migrations-frozen.yml`](../.github/workflows/migrations-frozen.yml) (reusable; `standards/scripts/check-expand-contract.mjs`)                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Self-hosted install and upgrade (apps)                                                                                                                                                                               | [`app-distribution-smoke.yml`](../.github/workflows/app-distribution-smoke.yml)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Package Laravel / PHP matrix matches the shared one (`"package": true`)                                                                                                                                              | [`package-matrix.yml`](../.github/workflows/package-matrix.yml) + `standards/scripts/check-package-matrix.mjs` (via standards drift); docs [`docs/package-matrix.md`](../docs/package-matrix.md)                                                                                                                                                                                                                                                                                                                                                                  |
| Fleet conventions F1–F46, F55 and F56 (repos with a `conventions` object; F35 is the upgrade clear-first config-cache workflow; F55 is AI-readable docs; F56 is HSTS, documented in operations, no static check yet) | `standards/scripts/check-conventions.mjs` (via standards drift; `--all` lists what a repo would have to fix); rules [`rules/conventions.md`](rules/conventions.md) and [`rules/operations.md`](rules/operations.md), error code registry [`error-codes.json`](error-codes.json); upgrade helper [`php/upgrade/`](php/upgrade/); pages [`docs/ai-readable-docs.md`](../docs/ai-readable-docs.md), [`docs/security-headers.md`](../docs/security-headers.md), [`docs/adr/0001-hsts-one-year-without-preload.md`](../docs/adr/0001-hsts-one-year-without-preload.md) |
| Fleet security F31–F33                                                                                                                                                                                               | `standards/scripts/check-fleet-security.mjs` via `fleet-security-check.yml` and the `fleetSecurity` drift option. See [operations rules](rules/operations.md#f31-security-discovery).                                                                                                                                                                                                                                                                                                                                                                             |
| Release SBOM, source archive, SLSA provenance and SBOM attestation, verified before upload (F33, F36)                                                                                                                | [`release-sbom.yml`](../.github/workflows/release-sbom.yml) (reusable, on `release: published`; the caller grants `id-token` and `attestations: write`)                                                                                                                                                                                                                                                                                                                                                                                                           |
| REUSE / SPDX licensing (F44)                                                                                                                                                                                         | [`reuse.yml`](../.github/workflows/reuse.yml) (reusable; check `reuse / lint`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Signed release tags (F23)                                                                                                                                                                                            | [`signed-tag.yml`](../.github/workflows/signed-tag.yml) (reusable, on tag push; check `signed-tag / verified`)                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Repository settings, labels, project, private vulnerability reporting, advisory CVE IDs (F15, F16, F19, F41)                                                                                                         | `node scripts/check-repo-settings.mjs [<repo> …]` in app-ui (reads `gh api`; `--fix-labels` creates the fleet labels); standard [`repo-settings.json`](repo-settings.json)                                                                                                                                                                                                                                                                                                                                                                                        |

Product standards drift also checks shared [date and time controls (F48)](../docs/date-picker.md#standards-drift) and [data tables (F49)](../docs/list-page.md#standards-drift).

`i18next/no-literal-string` runs with `{ "mode": "jsx-text-only" }`: JSX text, never attributes. Vite+ apps load `eslint-plugin-i18next` as an Oxlint JS plugin (`.oxlintrc.i18n.json`); repos still on ESLint load it with the rule off and turn it on from the ratchet command (`--rule`).

What CI cannot check (full-word names, docblocks, thin controllers beyond the `DB` rule, the release rules) is in the agent files, so every agent reads it before its first change.

## Repo-specific rules

The repo owns these files and sections:

- text outside the `qiick-standards` block in `AGENTS.md`, `CLAUDE.md` and `.github/copilot-instructions.md`, including the repo's own rules and quality-gate commands. Inline Boost blocks fail the check in all three files. The size and local topic link checks apply to `AGENTS.md`;
- repo-owned `docs/agents/` pages linked from `AGENTS.md`;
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

1. For a first install, select **Agent Skills** in `php artisan boost:install` and leave **AI Guidelines** unselected. Select MCP if the repo uses it.
2. Before running any unattended install or update, set and commit the literal `"guidelines": false` in `boost.json` alongside the repo's existing agents, skills and MCP selections. In Boost 2.10.4, running `php artisan boost:install --skills --mcp --no-interaction` skips guideline generation for that invocation and preserves the stored guideline selection. If that selection was `true`, the next `boost:update` will generate the inline guidelines again. Drift requires the explicit `false`.
3. With the saved selection disabled, refresh skills with `php artisan boost:update`. To refresh the skills and MCP configuration in an already configured repo, use `php artisan boost:install --skills --mcp --no-interaction` and omit `--mcp` if MCP is disabled. Configure skills separately for the agents that use them. Drift permits MCP-only setups.

During adoption, move the contents of any existing `<laravel-boost-guidelines>` block into `docs/agents/laravel-boost.md` before removing the block from the agent files. Preserve custom rules in that page or in a topical repo-owned page. Link the page from `AGENTS.md` with a trigger for Laravel PHP, Artisan, Inertia and framework test work. Review it when the locked frameworks or Boost change. The qiick rules take precedence where they differ.

If a repo uses Boost project rules, keep the entry point for `.ai/rules/index.md` in its repo-specific instructions. Agents read that index before planning or editing files, open all matching rules and search `.ai/rules/` for the task's keywords. Preserve any existing scoped rules when moving to skills-only installation.

Boost ships skills independently from guidelines. It can extract _path-scoped_ guidelines, but its installer has no option to send the entire rendered guideline document to an arbitrary Markdown file. To keep the root file short, use Boost's skills as the maintained guidance and the linked page for migrated guidelines. Put new custom skills in `.ai/skills/<name>/SKILL.md`. Boost reads `.ai/guidelines/` as input to its inline guideline generator. See the [Laravel Boost docs](https://laravel.com/docs/13.x/boost#agent-skills) and the [install](https://github.com/laravel/boost/blob/v2.10.4/src/Console/InstallCommand.php) and [update](https://github.com/laravel/boost/blob/v2.10.4/src/Console/UpdateCommand.php) commands of the version locked by Externa and Instituta at the inventory.

## Changing a rule

Edit `standards/` in app-ui only, run `npm run standards:sync` (this repo follows the pack too) and `npm test`, and open a PR naming the repos that need to re-sync. After the release, each repo bumps its `ref` and re-syncs.
