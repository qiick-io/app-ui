### Added

- Standards: **changelog fragments** ([release rules](standards/rules/release.md#changelog-fragments), decision of the maintainer 2026-12-23). A PR adds one file in `changelog.d/` instead of an entry in `CHANGELOG.md`, so open PRs no longer conflict with each other. The sync writes `scripts/changelog.mjs` and `changelog.d/README.md` into every repo. The release PR runs the script to fold the fragments into the new version section. On a PR, `app-ui-drift / standards` fails on an invalid fragment and on new lines under `[Unreleased]`.

### Upgrade notes

- **Every repo:** bump the `drift-check.yml` pin together with the standards `ref`. With the old pin, the check for new lines under `[Unreleased]` never runs.
- **Every repo:** after the re-sync, PRs add a fragment instead of an entry under `[Unreleased]`. Existing entries stay there until the next release. Open PRs that already have one move it to a fragment. Update the pull request template and `CONTRIBUTING.md` where they mention `CHANGELOG.md`.
- **Composer packages:** add `/changelog.d export-ignore` to `.gitattributes`.
