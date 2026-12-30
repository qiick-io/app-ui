### Changed

- **Supply chain (F24).** Deliberately vulnerable test fixture lock files: declare roots in `qiick-standards.json` → `supplyChainFixturePaths`, set `exclude-paths` on every overlapping Dependabot scope (nested directories and `**` globs), and prove real fixture lock paths are ignored via `git check-ignore` ([supply-chain.md](standards/rules/supply-chain.md); model [excubia-core #344](https://github.com/qiick-io/excubia-core/pull/344)).
- **Erasure.** Anonymous internal revision metadata (`revision` in the erasure fixture): E3b normalizes driver types, validates integer, digest and UTC timestamp shapes without echoing rejected values, and keeps leak and no-write checks strict; E6/E10 snapshots ignore revision columns only ([erasure.md](standards/rules/erasure.md#anonymous-revision-metadata-revision-columns), [compliance.md](standards/rules/compliance.md)).
- **`php-quality.yml`.** Job timeout raised to 45 minutes; the advisory PHPStan `max` step uses `--error-format=table` so it stays non-blocking without GitHub error annotations ([checks.md](standards/rules/checks.md)).

### Upgrade notes

- PHP repos with fixture lock files: set `supplyChainFixturePaths`, update `.github/dependabot.yml` and `.gitignore`, then re-sync standards. Packages with optimistic-lock revision columns: classify them as `revision` in `tests/Erasure/fixture.php`. Apps calling `php-quality.yml` pick up the timeout and advisory format on the next app-ui workflow pin.
