# Product starter files

[The new-product command](../../../docs/new-product.md) writes these files into a Laravel React starter-kit checkout. It substitutes the Composer package's repository name and the Artisan namespace. Existing files are kept. Keep the starter kit auth and app layouts, Fortify provider, and Vite+ setup.

## Wire Laravel

1. Disable **Registration** when the Laravel installer asks which Fortify features to keep. Keep email verification and TOTP. For a fresh kit that still has its Chisel markers, run:

    ```sh
    php artisan install:features --no-interaction \
        --answers='{"auth_features":["email-verification","2fa","passkeys","password-confirmation"]}'
    ```

    For a kit that has already finalized its feature selection, remove Fortify's registration feature and the links to its generated routes together. First-owner setup requires public registration to be disabled.

2. Install Spatie permission and publish its migration. Add Spatie's `HasRoles` trait to the user model and a `Gate::before` super-admin callback to `AppServiceProvider::boot()`. Return `null` for other users so Laravel runs the intended policy.

    ```sh
    php artisan vendor:publish --provider='Spatie\Permission\PermissionServiceProvider'
    ```

    ```php
    Gate::before(static fn (User $user): ?bool => $user->hasRole(RoleEnum::SuperAdmin->value) ? true : null);
    ```

3. Pass `then: require __DIR__.'/product.php'` to `withRouting()` in `bootstrap/app.php`. That file puts the health probes outside the web group and protects the setup POST with Laravel's web session, CSRF check and rate limit. Exempt only `health/live` from maintenance mode. Configure the database and Redis connect timeouts for the load balancer's probe deadline.

    ```php
    ->withMiddleware(function (Middleware $middleware): void {
        // Keep the starter kit's existing middleware configuration.
        $middleware->preventRequestsDuringMaintenance(except: ['health/live']);
        $middleware->trustProxies(headers: Request::HEADER_X_FORWARDED_FOR
            | Request::HEADER_X_FORWARDED_PROTO
            | Request::HEADER_X_FORWARDED_PORT);
    })
    ```

    Import `Illuminate\Http\Request`. The supplied `config/trustedproxy.php` provides Laravel's proxy address list from `TRUSTED_PROXIES`.

4. In the existing `withExceptions()` callback, register the response and keep the JSON rule for API and GraphQL routes. This is also where Laravel is told to keep the setup credential out of flashed input.

    ```php
    $exceptions->dontFlash(['setup_token']);
    $exceptions->report((new \App\Services\PersonalDataDatabaseErrorService)->report(...));
    $exceptions->respond(new \App\Http\Responses\RenderProductErrorResponse);
    ```

    Register the database reporting callback before raw exception reporters. Follow the [personal-data logging standard](../../../docs/logging-and-audit.md#database-errors-on-personal-data-paths) for caught failures, jobs and CLI.

5. Add the Excubia schedule to `routes/console.php`. The supplied `excubia.json` uses Excubia's default check set for the app and scans runtime dependencies. Push, runtime capture and exception reporting are opt-in. Use a shared cache store when the same app runs on multiple servers.

    ```php
    \Illuminate\Support\Facades\Schedule::command('excubia:check')->daily()->onOneServer();
    ```

6. In `bootstrap/app.php`, assign the existing application builder result to `$application` and capture runtime settings before returning it. This runs before Laravel loads `.env`.

    ```php
    \App\Console\Commands\InstallCommand::captureRuntimeConfiguration($application);

    return $application;
    ```

7. Refresh `composer.lock` with `composer update --lock` after the Composer name changes. Configure `APP_KEY`, the public URL and database before running `php artisan <command>:install`. The installer migrates, syncs permissions and optionally builds the frontend. It never writes `.env`, even with `--write-env`. That flag explicitly authorizes bootstrap on a production or runtime-configured host, including one with cached config. For managed deploys, have the deploy process run `migrate --force` and `<command>:sync-permissions`, then issue the link with `<command>:setup-link`. For local CI with preconfigured `.env` and assets built separately, use `--no-interaction --force --no-npm`. If using SQLite, create the empty database file before running the installer.

The installer prints an hour-long `<APP_URL>/setup#token=…` link after a successful install on an empty database. Open it to create the first verified super admin. The fragment travels in the setup form body. The database keeps a digest and expiry until the successful claim, then retains only the closed marker. `php artisan <command>:setup-link` replaces a pending link. Treat the URL like a password and keep it out of deployment logs. Public registration must stay disabled while first-owner setup is open.

Before the first release, fill in `PermissionEnum` and product role defaults, package schema checks and release-specific upgrade steps. See the [roles standard](../../../docs/roles-and-permissions.md) and [upgrade cache helper](../../php/upgrade/README.md). Record the operator steps in [docs/upgrade.md](docs/upgrade.md).

## Wire the React pages

1. Install the registry items printed by the CLI and the local Geist fonts using `npm install @fontsource-variable/geist @fontsource-variable/geist-mono`. Use `resources/css/product.css` for the imports in `resources/css/app.css`. Append the selected brand file after the shared theme. Keep other product CSS and Vite source paths. Replace the kit's Instrument Sans integration when using Geist.
2. Install the [private Inertia history guard](../../../docs/inertia-session-history.md) in the browser entry point before initializing Inertia. Apply the server-side encryption, cache headers and key clearing on each session invalidation path.
3. Import `./i18n` in the React entry point and in your SSR entry point if enabled. A product with its own i18next setup merges `locales/qiick` and `locales/product` into its existing resources.
4. Review `layouts/settings/product-layout.tsx` alongside the starter kit's `layouts/settings/layout.tsx`, then use the product layout at the latter path. Add the remaining Instance links to the manifest as those authorized screens are implemented. The starter shows Profile, Security and Appearance, which have routes in the kit.
5. In the app entry point's Inertia layout selector, return `null` for `auth/setup` and `errors/error-page`. Those pages choose their layout. Use `progress: routeProgress` from `@/lib/route-progress`. Show the Inertia `toast` flash (`{ type, message }`, such as the expired-session warning on the sign-in page) with `router.on('flash', …)` and the shared [toast helper](../../../docs/notifications.md), because the registry `sonner` item replaces the kit's `useFlashToast`. Outside development, call `installNonInertiaErrorToast(router, …)` from `@/lib/non-inertia-error` with a `toast.error` of `errors.unexpectedResponse` and an `errors.tryAgain` reload action, so a non-Inertia error response never opens Inertia's modal ([error pages](../../../docs/error-pages.md)). Apply the same layout selection to SSR when enabled.
6. In the starter kit's app sidebar, replace its `NavUser` call with the supplied `ProductNavUser`. In its optional header layout, replace `<UserMenuContent user={auth.user} />` with `<ProductUserMenuContent />`. Both come from `@/components/product-nav-user` and bind the shared registry menu to the product's routes. Pass the running release version as `VITE_APP_VERSION` when you build release assets. Use the [shell playground](../../../playground/src/screens/demo-shell.tsx) when adding product navigation.

Run `php artisan test --filter=ProductScaffoldTest`, build the frontend and check the setup, settings and error pages with the [accessibility gate](../../../docs/theme-tokens.md#contrast-gates).

## Distribution and API

- Use the supplied Dockerfile, Compose, Bake and Nginx files as the self-hosted baseline. Set `APP_KEY` and `APP_URL` in the Compose environment. Set `RUN_MIGRATIONS=true` for the initial start or a coordinated schema change, then run `docker compose exec app php artisan <command>:setup-link` on the first install. The default container health check uses liveness. Configure traffic admission against `/health/ready`. Run a scheduler and queue worker as separate services with the same configuration where required.
- Terminate TLS at the reverse proxy and keep the app port private. Set `TRUSTED_PROXIES` to the verified peer IP seen by the app (often the Docker bridge gateway for a proxy on the host). Separate multiple proxy IPs with commas. The starter accepts only literal IPs and ignores `*`, `**` and any CIDR. Leave the setting empty for direct serving. Configure the edge to replace inbound forwarding headers and preserve the public `Host`. Rebuild cached config or recreate the app container after changing the setting. See the [reverse proxy cookbook](https://docs.qiick.io/externa/reverse-proxy).
- Before a tagged release, build for amd64 and arm64 with `docker buildx bake` and follow the [distribution and provenance rules](../../rules/distribution.md). Set the image name to the real GitHub repository when it differs from the Composer package basename.
- If the product exposes a public API, populate `resources/openapi/public-v1.yaml` with its routes, responses and resources. Keep the schema and the served export in sync as described in the [API standard](../../../docs/api.md).
