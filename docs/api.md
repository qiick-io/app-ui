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

## Bounds for collection responses

Every REST list, GraphQL collection and MCP list tool that can grow with user data must apply a server-side page size or payload cap, including nested lists. The only exception is a provable small hard maximum documented in code next to the query. Apply filters and access checks before paging. For an explicitly capped subset, return its size and a matching total so the caller can show “showing N of M”. If an exact count is expensive at 1 million rows, cap or estimate the total and say how it should be interpreted. For example, return `total: 1000` with `total_is_capped: true` so the caller can display “Showing 50 of 1,000+”. Document capped or estimated totals in the API contract and preserve the meaning of fields in existing responses.

Document each REST endpoint's pagination method and maximum page size in OpenAPI. Keep the established Laravel `data`, `links` and `meta` envelope and pagination links. Use the existing offset contract where published and Laravel cursor pagination where warranted by the size of the list. Laravel cursors encode the sort values, so use public fields such as the public UUID. In GraphQL, give each growing connection a maximum page size and return continuation metadata. MCP list cursors are opaque strings. Clients send them back unchanged, and the server owns their encoding.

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

Named rate limiters in `AppServiceProvider` (`api`: 60/min per key or IP) and an optional per-key `rate_limit_per_minute`. Throttle API routes with `qiick/laravel-http-basics`' `ThrottleRequestsWithRateLimitHeadersMiddleware` (Laravel's `ThrottleRequests` plus the IETF fields), so every throttled response carries:

- `RateLimit-Policy: "<limiter>";q=<limit>;w=<window seconds>` and `RateLimit: "<limiter>";a=<requests left>;w=<seconds until reset>` (draft-ietf-httpapi-ratelimit-headers-12 §2 and §3). The identifier is the named limiter, never the key, user id or IP address (draft §10).
- On **429**, also **`Retry-After`** (RFC 9110 §10.2.3), with `a=0` and `w` equal to it.

A 429 that a product or package builds by hand (a per-key or per-grant limiter outside `throttle`) sends the same three fields from its own limiter. `X-RateLimit-Limit` / `X-RateLimit-Remaining` (and `X-RateLimit-Reset`) are deprecated: Laravel still sends them for one minor release so clients can switch, and laravel-http-basics 1.1 removes them. New code and docs name only the IETF fields. Do not invent custom header names. CORS only for the origins the operator configures, and expose `RateLimit`, `RateLimit-Policy` and `Retry-After` to them.
