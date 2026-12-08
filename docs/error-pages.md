# Error pages

**Registry:** `error-page`, `page-layout`, `empty`, `button`.

**Starter:** [error response](../standards/templates/product/app/Http/Responses/RenderProductErrorResponse.php), [Inertia page](../standards/templates/product/resources/js/pages/errors/error-page.tsx), and [Laravel wiring](../standards/templates/product/README.md#wire-laravel).

## Behaviour

- One page, `pages/errors/error-page.tsx`, with the registry’s `ErrorPage` inside the product’s selected layout: inside the app shell when the user is signed in, the auth layout when not; `Empty` with an icon, a title, one sentence and a single action ("Back to dashboard" / "Sign in" / "Try again").
- Statuses and copy keys: `errors.403.*` (no permission: name what is missing only if the user may know it), `errors.404.*`, `errors.500.*` (no details, no stack trace; the request id if logged), `errors.503.*` (maintenance or a dependency down: "back soon").
- In `bootstrap/app.php`, `->withExceptions(fn (Exceptions $exceptions) => $exceptions->respond(...))`: for `403`, `404`, `500`, `503` and a non-JSON request, outside `app()->hasDebugModeEnabled()` for 500, render `Inertia::render('errors/error-page', ['status' => $status])->toResponse($request)->setStatusCode($status)` with the shared props. `api/*`, GraphQL and `expectsJson()` keep Laravel's JSON errors.
- Guests hitting a 404 inside the app are redirected to the login first, so a URL does not reveal what exists.
- A `419` (expired session) reloads the page with a toast, never an error page.
- For sensitive settings (password, 2FA, API keys) require Fortify confirm-password / step-up as already used in auth features, asked only at confirmation time ([sensitive-actions.md](sensitive-actions.md)); do not invent a second session-expiry page. Idle logout, if a product adds it, must land on login with a single plain reason toast.
- A browser test visits each status in light and dark and runs the axe check.
