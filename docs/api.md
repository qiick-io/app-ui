# API conventions

**Registry:** the API key screen and its baseline (storage, scopes, rotation, the show-once secret) are [api-keys.md](api-keys.md).

**Starter:** [OpenAPI skeleton](../standards/templates/product/resources/openapi/public-v1.yaml) and [API key contract](api-keys.md). Implement the product routes, controllers and resources against the URI and response shapes below.

Only when the spec asks for a public API; the Inertia UI never calls it.

## Shape

- REST under `/api/v1` (`apiPrefix: 'api'` in `bootstrap/app.php`, `Route::prefix('v1')`). A breaking change is `/api/v2`, side by side; `v1` keeps working until a major release removes it.
- Controllers in `app/Http/Controllers/Api/V1/`, thin like the others, calling the same `*Action` / `*Service` classes as the UI (`standards/rules/code.md`, layer 5).
- Responses are `*Resource` classes in `app/Http/Resources/Api/V1/`: explicit fields, snake_case keys, instants as RFC 3339 `date-time` in UTC (`2026-12-12T09:30:00.000000Z`, F53) and record ids as UUID strings. No database bigint leaves the app (fleet decision 2026-11-20): a UUID is the id, not an extra field beside a numeric id. Lists paginate with Laravel pagination meta and the query params below. Registry items still accept numeric ids through `RecordId` so apps can migrate without a breaking change; see [forms.md](forms.md#record-ids).
- Errors are Laravel's JSON: `422` with `errors`, `401`, `403`, `404`, `429`. Never an HTML page under `/api`.

## List query params

Public list endpoints use Laravel pagination meta. Query params: `page`, `per_page` (cap `config('api.max_per_page')`, 100), `sort` (`field` or `-field` for desc), `search`. Extra filters are flat snake_case query keys matching the resource attributes (no `filter[...]` nesting unless OpenAPI declares it). Same names as the admin list where the resource is shared.

## Idempotency

Require `Idempotency-Key` on create (and other retryable) endpoints. Same key + body replays the original response; same key + different body → `idempotency_payload_mismatch`; bucket per credential. Use `qiick/laravel-http-basics`, not a home-grown store.

## OpenAPI

Fill in the generated OpenAPI 3.1 skeleton in `resources/openapi/public-v1.yaml`. Keep it as a hand-written spec, served as JSON at `GET /api/v1/openapi.json`. A test checks that every route in `routes/api.php` is in the spec and that the served file parses; an SDK, if any, is generated from it (`openapi-typescript`).

## Reference and MCP clients

Publish the human-readable API and MCP reference on the product's docs site. Link there from the app's help navigation. The machine-readable OpenAPI endpoint and the MCP transport stay at their documented endpoints.

The in-app MCP administration surface is the OAuth clients list, available only on a product that hosts MCP. Use the shared [list page](list-page.md) for it and authorize access via the product's policy. Keep MCP tools, schemas, and examples on the docs site.

## Authentication

- API keys, not user sessions: `{product}_{live|test}_{id}{secret}` (three-letter product, 8-character id, 32-character secret; SHA-256 of the **whole** token; `key_prefix` is `{product}_{live|test}_{id}`). Shown once (`flash.plain_text_api_key`). Sent as `Authorization: Bearer <key>`. Contract code: `qiick/laravel-api-keys`.
- Columns, the `<resource>:(read|write)` scope vocabulary, rotation, revocation, expiry, `ip_not_allowed` and the activity log: [api-keys.md](api-keys.md).
- No Sanctum or Passport unless the spec needs OAuth for third parties (then Passport, asked first).

## Limits

Named rate limiters in `AppServiceProvider` (`api`: 60/min per key or IP), an optional per-key `rate_limit_per_minute`, and `X-RateLimit-Limit` / `X-RateLimit-Remaining` headers. On **429**, also emit **`Retry-After`** (Laravel `ThrottleRequests`). Do not invent custom header names. CORS only for the origins the operator configures.
