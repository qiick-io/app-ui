# Contributing

Thanks for helping. This repository follows the qiick standards (`AGENTS.md`); the essentials:

1. **Open or pick an issue first.** One topic per pull request.
2. **Branch from `develop`** as `<type>/<issue>-<kebab-slug>` (`feat/42-project-registration`).
3. **Conventional Commits.** Types: `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `chore`, `ci`, `build`, `security`. Pull requests are squash-merged, so the PR title is the commit.
4. **Open the pull request against `develop`**, saying what changed, why, and `Closes #<issue>`.
5. **Run the quality gate before pushing:** <!-- this repository's commands, e.g. `composer test`, `composer lint`, `composer analyse` -->.
6. **Tests:** every behaviour change adds or updates a test that fails without it.
7. **Changelog:** a user-visible change adds a file in `changelog.d/` (see its `README.md`). Do not edit `CHANGELOG.md`.
8. **Reviews** use [Conventional Comments](https://conventionalcomments.org/) (`suggestion (non-blocking): …`).

## Security issues

Never open a public issue for a vulnerability. Follow `SECURITY.md` (GitHub private vulnerability reporting).

## Conduct

Everyone taking part follows the `CODE_OF_CONDUCT.md`.

## Licence

By contributing you agree that your contribution is licensed under this repository's licence (`LICENSE`, and `REUSE.toml` for files under other licences).
