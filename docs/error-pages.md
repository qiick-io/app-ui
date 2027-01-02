# Error pages

**Registry:** `error-page`, `page-layout`, `empty`, `button`.

**Starter:** [error response](../standards/templates/product/app/Http/Responses/RenderProductErrorResponse.php), [Inertia page](../standards/templates/product/resources/js/pages/errors/error-page.tsx), and [Laravel wiring](../standards/templates/product/README.md#wire-laravel).

## Behaviour

- One page, `pages/errors/error-page.tsx`, with the registry’s `ErrorPage` inside the product’s selected layout: inside the app shell when the user is signed in, the auth layout when not; `Empty` with an icon, a title, one sentence and a single action ("Back to dashboard" / "Sign in" / "Try again").
- Statuses and copy keys: `errors.403.*` (no permission: name what is missing only if the user may know it), `errors.404.*`, `errors.500.*` (no details, no stack trace; the request id if logged), `errors.503.*` (maintenance or a dependency down: "back soon").
- In `bootstrap/app.php`, `->withExceptions(fn (Exceptions $exceptions) => $exceptions->respond(new RenderProductErrorResponse))`: for `403`, `404`, `500`, `503` and a non-JSON request, outside `app()->hasDebugModeEnabled()` for 500, render `Inertia::render('errors/error-page', ['status' => $status])->toResponse($request)->setStatusCode($status)` with the shared props. `api/*`, GraphQL and `expectsJson()` keep Laravel's JSON errors.
- An Inertia request gets the page for **every** error status, because Inertia shows any other response in a modal filled with a raw page. The response keeps its HTTP status and `Retry-After` / rate-limit headers; the page shows the nearest copy (429 → 503, 401 → 403, other 5xx → 500, other 4xx → 404).
- If the shared props fail (often the database that caused the error), an Inertia request gets the page again without shared props in the auth layout. A full page load keeps Laravel's page, because the root view could wait on the same database.
- The page never carries or uses up session flash: it sets Inertia's native flash (`Inertia::flash()`, such as a one-time API key) aside while it renders, then keeps it and the legacy `success` / `error` / `warning` strings for the next page. Validation errors reach the page once and age out as usual.
- A response that already works stays as it is: a redirect, an Inertia page, or an exception-carried `X-Inertia-Location` (409). The page keeps `Retry-After`, `Allow` and the rate-limit headers, and the exception's own headers.
- A `419` (expired session) goes back to the previous page with an Inertia `toast` flash, never an error page. The previous page must have the same scheme, host and port, never a foreign `Referer`. A guest goes straight to sign-in, with that page as the intended URL, so a second redirect cannot drop the toast.
- An Inertia form post or other change that fails with a 5xx gets the page too, with its status and headers, not a redirect. "Try again" reloads the page after a 5xx only for a `GET` or `HEAD`: after a change the recovery link stays the only action, because a retry would repeat the request as a `GET`.
- Outside development, the browser entry point installs the starter's `lib/non-inertia-error.ts` on Inertia's `httpException` event: a response without the `X-Inertia` header (a proxy error, a plain-text 503) shows an error toast with a reload action instead of the modal. Development keeps the modal for the framework's debug page.
- For sensitive settings (password, 2FA, API keys) require Fortify confirm-password / step-up as already used in auth features, asked only at confirmation time ([sensitive-actions.md](sensitive-actions.md)); do not invent a second session-expiry page. Idle logout, if a product adds it, must land on login with a single plain reason toast.
- A browser test visits each status in light and dark and runs the axe check.
