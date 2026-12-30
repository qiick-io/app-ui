### Changed

- **Supply chain (F24).** Deliberately vulnerable test fixture lock files are excluded from Dependabot version scans, Scorecard/OSV and dependency-graph noise: declare roots in `qiick-standards.json` → `supplyChainFixturePaths`, mirror them in Dependabot `exclude-paths`, ignore fixture lock kinds in `.gitignore` with `git add -f` for tracked copies, and use exact-path Dependabot auto-triage where GitHub still alerts ([supply-chain.md](standards/rules/supply-chain.md); model [excubia-core #344](https://github.com/qiick-io/excubia-core/pull/344)).
- **Erasure.** Anonymous internal revision metadata columns (`revision` in the erasure fixture) are excluded from E3/E6/E10 personal-column and snapshot checks and from export seed parity ([erasure.md](standards/rules/erasure.md#anonymous-revision-metadata-revision-columns), [compliance.md](standards/rules/compliance.md)).
- **`php-quality.yml`.** Job timeout raised to 45 minutes; the advisory PHPStan `max` step uses `--error-format=table` so it stays non-blocking without GitHub error annotations ([checks.md](standards/rules/checks.md)).

### Upgrade notes

- PHP repos with fixture lock files: set `supplyChainFixturePaths`, update `.github/dependabot.yml` and `.gitignore`, then re-sync standards. Packages with optimistic-lock revision columns: classify them as `revision` in `tests/Erasure/fixture.php`. Apps calling `php-quality.yml` pick up the timeout and advisory format on the next app-ui workflow pin.