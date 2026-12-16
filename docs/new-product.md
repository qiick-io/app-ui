# Starting a new qiick product

From an empty repository to a first green CI, in order. The product spec says _what_ to build; everything about _how_ (stack, structure, UI, code, tests, CI, release, distribution) is in this repo, and CI enforces it. Read this page once, then the managed block of the new repo's `AGENTS.md` (written in step 3) before every task.

Use the kebab-case product name for its Artisan namespace. An integrated product can ship its app as `qiick/<product>-core`. A split product can ship the library as `qiick/<product>-core` and the Laravel app as `qiick/<product>-app`. Use the same package name in Composer and distribution CI.

Use the [new-product blueprint checklist](new-product-checklist.md) to review the product surfaces before opening the first PR.

## 1. Create the app from the starter kit

Follow the [fleet stack](../standards/rules/stack.md). Use PHP 8.4 or newer and Node 26. Choose npm and SQLite, keep Fortify email verification and TOTP, and deselect public registration for the first-owner setup.

```bash
laravel new <repository> --react --pest --npm --database=sqlite --git
cd <repository>
```

- Set `"engines": { "node": "26.x" }` in `package.json`. Keep the starter kit's Vite+ tools and wire the synced Oxlint profiles into the [quality gate](../standards/rules/stack.md#one-lint-and-format-toolchain).
- Install the approved stack packages listed in the [dependency baseline](../standards/dependency-baseline.json). The supplied roles and observability stubs need `spatie/laravel-permission` and `qiick/excubia-core` in Composer's runtime requirements. Use i18next 27 and react-i18next 18 with the supplied English, Italian and German resources.
- Set `Model::shouldBeStrict(! app()->isProduction())` in `AppServiceProvider::boot()`.

## 2. Pin app-ui and scaffold the qiick files

From a checkout of the [app-ui release](https://github.com/qiick-io/app-ui/releases):

```bash
git -C ../app-ui fetch --tags && git -C ../app-ui checkout vX.Y.Z
node ../app-ui/scripts/new-product.mjs --target . --name <repository> --preset Teal --ref vX.Y.Z
```

For a split product, the command can name the app package and Artisan namespace independently:

```bash
node ../app-ui/scripts/new-product.mjs --target ../foruli-app --name foruli-app \
    --package qiick/foruli-app --command foruli --type media --preset Beech --ref vX.Y.Z
```

By default, the Composer package is `qiick/<name>` and Artisan uses the name without its final `-app` or `-core`. If `--name` is the unsuffixed product name and the target directory is its `-app` or `-core` repository, the Composer name follows the directory. Use `--package vendor/package` and `--command name` to override those defaults. The default `--name` is the target directory name. Run the command with the app-ui checkout at the ref you are pinning.

| Product type    | Recommended `requiredItems`                                                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app` (default) | Base theme, selected brand preset, shell, page layout and header, empty state, settings navigation and form actions, and toasts.                              |
| `media`         | The app items plus the shared files grid.                                                                                                                     |
| `package`       | Empty for a standalone Composer library. Start from the package's own `composer.json`, pass `--type package` and add the [package matrix](package-matrix.md). |

For apps, new-product pins the registry in `components.json` and the reusable workflows in `.github/workflows/qiick.yml`. It sets the Composer package name, writes the recommended items to a new `qiick-standards.json`, stages the [first-party app templates](../standards/templates/product/README.md), and runs the standards sync. An existing standards manifest and its pin are preserved. Review the recommended items against the spec and document any [registry divergences](../standards/rules/checks.md).

The scaffold creates an empty `standards/third-party-origins.json`. Document each required external browser origin under [F47](../standards/rules/operations.md#f47-third-party-browser-origins).

## 3. Agent files

- Fill `tests/Arch/naming-architecture.php`: the root namespace and the starter-kit scaffolding (Fortify actions, `HandleInertiaRequests`, `HandleAppearance`, `app/Concerns/*`), one reason per entry.
- Below the managed block in `AGENTS.md`, add **only** the repo's own rules: the product in two sentences, its quality-gate commands, and any pre-release exception (for example "migrations may change until v1.0.0-beta.1").
- Add `laravel/boost` `^2.10` to `require-dev`, copy `standards/templates/boost.json` to the product root, copy the shared `.github/skills` tree from another product (or seed it once), apply the Boost exclusions from `standards/templates/product/.dockerignore`, then run `php artisan boost:install --mcp --no-interaction` and confirm `boost.json` is unchanged. Do not enable Boost guidelines and do not run `--skills` on first install if that would diverge from the fleet subset: keep `AGENTS.md` / `CLAUDE.md` slim and put any kept Boost guidance in `docs/agents/laravel-boost.md`, linked from the product section of `AGENTS.md`. Document operator installs as `composer create-project --no-dev`.

## 4. UI and settings

Run the registry install commands printed by new-product and follow the [React wiring](../standards/templates/product/README.md#wire-the-react-pages). For a Teal app, the default items are:

```bash
npx shadcn@latest add @qiick/theme @qiick/shadcn-utilities @qiick/app-shell @qiick/nav-user @qiick/page-layout @qiick/page-header @qiick/page-empty-state @qiick/empty @qiick/settings-navigation @qiick/settings-form-actions @qiick/setup-closed @qiick/error-page @qiick/route-progress @qiick/toast @qiick/format @qiick/sonner @qiick/command-palette @qiick/keyboard-shortcuts @qiick/data-table @qiick/filter-bar @qiick/date-picker @qiick/date-range-picker @qiick/unsaved-changes-guard --overwrite
npx shadcn@latest add @qiick/roles-page --overwrite   # omit when recording a roles-page divergence
```

Run `new-product.mjs --help` for the presets available from the checked-out registry. Import the selected preset after `qiick-theme.css` as shown in the [theme guide](theme.md).

For a product with a [Roles page divergence](roles-and-permissions.md#roles-page), record the divergence and omit the roles page install. Install `@qiick/invitation-flow` when the product [invites users](auth.md#invitations).

Mount the [command palette](command-palette.md) and [shortcuts dialog](keyboard-shortcuts.md) in the authenticated layout and use [route progress](page.md#loading) in the Inertia entry point. Each additional screen follows its pattern in the [app-ui catalogue](README.md). Ask the maintainer when no pattern fits.

## 5. Install, health and distribution

Follow the [Laravel wiring](../standards/templates/product/README.md#wire-laravel) to register health and setup routes, proxy trust, errors, Spatie permissions and the Excubia schedule. Configure the app key, public URL and database before running `php artisan <command>:install`. The installer leaves `.env` untouched and requires explicit `--write-env` consent to bootstrap in production or with runtime settings. On a managed host, use the deploy process to run migrations and sync permissions, then issue the one-time link with `php artisan <command>:setup-link`. Complete the [first-run setup pattern](auth.md#first-run-setup) against the product's organisation model before shipping. Local CI with a preconfigured `.env` can run `php artisan <command>:install --no-interaction --force --no-npm` and build assets separately.

The supplied Dockerfile, Compose, Bake and Nginx files are the [distribution baseline](../standards/templates/product/README.md#distribution-and-api). The generated upgrade command uses [clear-first config handling](../standards/php/upgrade/README.md). Add the installed packages' schema checks and release-specific upgrade steps.

Complete the [roles and groups](roles-and-permissions.md), [security headers](security-headers.md) and [audit](logging-and-audit.md) standards. Add [OIDC](auth.md), the [public API](api.md), [realtime](realtime.md) and [AI](ai-backend.md) as the product needs them.

## 6. CI

The app's own workflow runs the quality gate on every push and PR to `develop` / `main`: `composer install`, `npm ci`, `npm run build`, `pint --test`, `php artisan test`, `npm run lint`, `format:check`, `types:check`, `knip`, `lint:i18n`, and the axe smoke test (`tests/Browser/A11ySmokeBrowserTest.php`) on PRs. `.github/workflows/qiick.yml` from step 2 adds the shared checks, among them `php-quality` (PHPStan, its ratchet and Pest with coverage).

A new product starts at the quality floor and never goes below it ([automated checks](../standards/rules/checks.md)):

- **PHPStan level 8, baseline 0:** `level: 8` in `phpstan.neon` and no `phpstan-baseline.neon`. Fix every error from the first commit; the ratchet fails on a lower level and on any baselined error.
- **A coverage floor:** after the first green test run with coverage, commit the total as `coverage-floor.txt`. Locally, with pcov or Xdebug: `vendor/bin/pest --coverage-clover=build/qiick-coverage.xml && node scripts/qiick-ratchet.mjs coverage --clover build/qiick-coverage.xml --update`. Without the file the `php-quality` job fails and prints the number to commit. Raise it with `--update` whenever coverage grows by a point or more.

Push the bootstrap to `develop`, open a PR for the first feature, and get every check green.

## 7. Ask the maintainer to protect the branches

Agents never change repository settings. Ask the maintainer to:

- require these checks on `develop` and `main` (names as GitHub shows them):
    - the app's own jobs (tests on SQLite, lint / types / format, the accessibility smoke);
    - `pr-title / commitlint`, `app-ui-drift / standards`, `app-ui-drift / drift`, `php-quality / php-quality`, `ui-quality / ui-quality`, `migrations-frozen / migrations-frozen`, `distribution-smoke / smoke`;
- allow squash merges only, and delete branches after merge;
- add Renovate (or keep Dependabot) with the app-ui preset from [`RELEASING.md`](../RELEASING.md#how-apps-pin-and-upgrade), so app-ui releases arrive as PRs;
- create the Packagist package and the GHCR package once the first release is tagged.

## Verify the starter

In app-ui, run `npm ci`, `npm run build` and `node scripts/smoke-new-product.mjs`. The smoke builds a pinned Laravel React starter in a temporary directory, installs the registry from this checkout, and exercises the generated setup, permissions, health and upgrade paths against SQLite. Add `--docker` to validate the container build as CI does.
