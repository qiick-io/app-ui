# qiick standards

These rules apply from the first task. Follow the linked topic pages before the listed work. More specific repository rules live below the generated block. Edit the [standards source](https://github.com/qiick-io/app-ui/tree/develop/standards) and run the sync to change shared rules. Use the [new product guide](https://github.com/qiick-io/app-ui/blob/develop/docs/new-product.md) to start a product.

## Git, commits and pull requests

- Write code, comments, docs, commits, issues and PRs in English. Use Conventional Commits for commits and PR titles so the squash commit has a valid title.
- One issue, one branch, one PR into `develop`. Branch from `develop` as `<type>/<issue>-<kebab-slug>`. Never commit directly to `develop` or `main`. Explain what changed and why, add `Closes #<issue>`, and set the assignee, labels, milestone and project at creation.
- Agents never merge PRs. Keep PRs up to date and wait for green required checks. Never bypass branch protection, use `--admin` or `--no-verify`, or force-push a shared branch.
- Use only the maintainer's GitHub account. Verify the active login with `gh auth status`. Never add tool or AI attribution or `Co-authored-by` trailers.
- Ask the maintainer before adding a dependency, changing repo settings or secrets, using paid services or accounts, or going beyond the issue.
- Poll CI at most once every 3 minutes. Stop only processes you started, by PID. Never use `pkill` or `killall`.

## Security, data and operations

- Report vulnerabilities privately as directed by `SECURITY.md`. Never commit secrets, keys, tokens, personal contact details or a real `.env`. Only `.env.example` belongs in git.
- Before every migration, read the `.env` in use to verify the connection and database. Use only your own worktree's database. Preserve published migrations after the applicable freeze. Use expand / contract after stable so the previous release still works.
- Products keep deploy, incident, secrets and backup runbooks, record restore drills, and document personal data, retention, processors, export and erasure. Telemetry requires operator opt-in. Follow the security and privacy standards before changing any of these.
- Preserve supply-chain audits, signed tags, build provenance and SBOMs. Keep health endpoints and daily Excubia checks in products. Self-host browser dependencies and document every allowed third-party browser origin.

## Releases

`develop` is the integration branch. `main` holds releases only. When asked for a release, open a `develop` → `main` PR with the changelog and included PRs, then stop. Version bumps, tags, GitHub Releases, package or image publishing, pushes to `main`, `master` or `release/*`, and visibility changes require the maintainer's explicit instruction in the current conversation.

## Running checks

Run the narrowest tests while iterating and the repository's full quality gate before every push. Use the stack and commands in the repository section below.
