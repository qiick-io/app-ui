### Fixed

- **Drift check.** `drift-check.yml` reads the registry from its app-ui checkout instead of downloading every item, so a rate limit (HTTP 429) no longer fails the check. It works with any registry pin: a repo gets it by updating the workflow's `uses:` pin only.
