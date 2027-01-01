# Backend conventions

How the five layers look in a qiick app. Each topic has a pattern page with its contract and app-ui starting point.

| Topic                                                  | Page                                                                          |
| ------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Auth pages, 2FA, passkeys, SSO through Signaculum      | https://github.com/qiick-io/app-ui/blob/develop/docs/auth.md                  |
| Roles, permissions, policies, `<app>:sync-permissions` | https://github.com/qiick-io/app-ui/blob/develop/docs/roles-and-permissions.md |
| Error pages 403 / 404 / 500 / 503                      | https://github.com/qiick-io/app-ui/blob/develop/docs/error-pages.md           |
| REST API, OpenAPI, rate limits                         | https://github.com/qiick-io/app-ui/blob/develop/docs/api.md                   |
| API keys: storage, scopes, rotation, revocation        | https://github.com/qiick-io/app-ui/blob/develop/docs/api-keys.md              |
| Realtime: Reverb, channels, presence                   | https://github.com/qiick-io/app-ui/blob/develop/docs/realtime.md              |
| Security headers                                       | https://github.com/qiick-io/app-ui/blob/develop/docs/security-headers.md      |
| Logging and activity (audit) log                       | https://github.com/qiick-io/app-ui/blob/develop/docs/logging-and-audit.md     |
| CSV export (RFC 4180, formula injection)               | https://github.com/qiick-io/app-ui/blob/develop/docs/csv-export.md            |
| AI backend: providers, tools, approvals                | https://github.com/qiick-io/app-ui/blob/develop/docs/ai-backend.md            |

## Requests and controllers

- Every write takes a `FormRequest` in `app/Http/Requests/<Area>/`: `Store<Model>Request`, `Update<Model>Request`, `Bulk<Model>ActionRequest`; shared rules live in `app/Http/Requests/Concerns/*Trait.php` (`ValidatesListPerPageTrait`, `ValidatesSearchQueryTrait`). `authorize()` checks the permission (or the policy); `rules()` validates the whole payload at the trust boundary.
- A controller method receives the request, builds a `*Data` DTO from `validated()`, calls one `*Action` (write) or `*Service` (read), and returns an Inertia page, a redirect with a flash message, or a `*Resource`. Index pages paginate on the server (`?page`, `?per_page`, `?sort`, `?search`).
- Wayfinder generates the frontend route helpers (`@/routes/...`, `@/actions/App/Http/Controllers/...`): never hard-code a URL in TypeScript.

## Bound growing collection reads

Paginate or bound every query whose results can grow with user data, including nested relationships. Apply authorization and filters before the bound. Cap page and batch sizes on the server. Use progressive requests or a capped payload that shows “showing N of M” when the caller receives a subset. If the exact total is expensive at 1 million rows, use a capped or estimated total and label it, for example “Showing 50 of 1,000+”. Exports stream from bounded chunks and jobs process bounded chunks without collecting the entire result in memory. The only exception is a provable small hard maximum, documented next to the query as `// collection-max: <N> <what enforces the maximum>`.

For keyset pagination, use a stable, indexed order with a unique, non-null final key. Laravel cursors encode the ordering values, so use values allowed in the public contract. This example orders by the time-ordered public UUID with an index on `(organisation_id, public_id)`. Apply the query in the read service with the authorized organisation ID. For MCP, the server wraps the continuation in its own opaque cursor.

```php
$visibleRecords = Record::query()->where('organisation_id', $organisationId);

$recordPage = (clone $visibleRecords)
    ->orderBy('public_id')
    ->cursorPaginate(self::PAGE_SIZE);
```

When a view using this query needs a capped total, count a limited subquery over the same filtered rows. Read one extra match to distinguish an exact count at the cap from a lower bound. With `TOTAL_COUNT_CAP` set to 1,000, the outer count reads at most 1,001 matches.

```php
$countedRecords = (clone $visibleRecords)
    ->select('public_id')
    ->limit(self::TOTAL_COUNT_CAP + 1);
$matchingCount = DB::query()->fromSub($countedRecords, 'counted_records')->count();
$total = min($matchingCount, self::TOTAL_COUNT_CAP);
$totalIsCapped = $matchingCount > self::TOTAL_COUNT_CAP;
```

In a job, process one chunk at a time using a stable key. The action must be safe to repeat on retry. For a job that can exceed the worker's time limit, checkpoint the last completed key and continue in another job.

```php
Record::query()
    ->where('organisation_id', $organisationId)
    ->chunkById(self::BATCH_SIZE, function (Collection $records) use ($refreshRecordAction): void {
        foreach ($records as $record) {
            $refreshRecordAction->execute($record);
        }
    });
```

[Laravel cursor pagination](https://laravel.com/docs/13.x/pagination#cursor-pagination) · [Laravel Eloquent chunking](https://laravel.com/docs/13.x/eloquent#chunking-results)

## Permissions and policies

- Permissions are a string-backed `app/Enums/PermissionEnum.php` (`CanShowUsers = 'can-show-users'`, `can-<verb>-<resource>`), roles a `RoleEnum` (`super-admin`, `admin`, …), stored with `spatie/laravel-permission`.
- `php artisan <app>:sync-permissions` creates the missing permissions from the enum, grants new ones to `admin`, clears the permission cache and writes `resources/js/enums/permission-enum.ts`. `<app>:install` and `<app>:upgrade` run it; never seed permissions by hand.
- Route groups are gated with the `permission:<value>` middleware; record-level decisions (ownership, state) live in `app/Policies/*Policy.php`, called through `Gate::authorize()` or `authorize()`. `Gate::before` grants `super-admin` everything.
- The UI receives `auth.permissions` as a shared Inertia prop and hides what the user cannot do (`useCan()`); disable-with-tooltip is only for temporary blockers, never a permanent permission miss. The server check is the one that counts.

<!-- qiick-standards:detail when: touching PHP requests, controllers, authorization, APIs, security headers, rate limits, activity logging, broadcasting, AI tools, health endpoints or Artisan commands -->

## API

Only when the spec asks for one: REST under `/api/v1`, `*Resource` responses, a hand-written OpenAPI file served at `/api/v1/openapi.json`, named rate limiters. List query params: `page`, `per_page` (cap 100), `sort` (`field` / `-field`), `search`, plus flat snake_case filters (no `filter[...]` nesting unless OpenAPI declares it). Require `Idempotency-Key` on create and other retryable writes (`qiick/laravel-http-basics`). Emit the IETF `RateLimit-Policy` and `RateLimit` fields (`ThrottleRequestsWithRateLimitHeadersMiddleware` from `qiick/laravel-http-basics`), and `Retry-After` on 429; `X-RateLimit-*` is deprecated for one minor. Details: https://github.com/qiick-io/app-ui/blob/develop/docs/api.md. API keys (hashed, `<resource>:(read|write)` scopes shared by REST and MCP, show-once secret, rotation). Show the server-computed effective access in the create drawer and on saved keys, using the intersection of scopes and the principal’s current permissions: https://github.com/qiick-io/app-ui/blob/develop/docs/api-keys.md

## Security

- `SetSecurityHeadersMiddleware` on the `web` group (CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), configured in `config/security.php` or `config/http-basics.php`. **F56:** production HTTPS sends `Strict-Transport-Security: max-age=31536000` without `includeSubDomains` or `preload`; prefer the app header, or a host-level header when the app one is off, never both with different values ([security headers](https://github.com/qiick-io/app-ui/blob/develop/docs/security-headers.md), [operations F56](https://github.com/qiick-io/app-ui/blob/develop/standards/rules/security.md#f56-http-strict-transport-security)).
- The strict nonce CSP from `laravel-http-basics` needs a proxy that leaves scripts untouched: behind Cloudflare turn off Rocket Loader, Email Address Obfuscation, Zaraz / auto-injected analytics and Mirage, or pages render blank; verify after deploy that the login page's script tags keep `type="module"` and the nonce (Excubia incident, 2026-11-29). Details: https://github.com/qiick-io/app-ui/blob/develop/docs/security-headers.md
- Rate limiters for login, 2FA, passkeys and sensitive actions; `DB::prohibitDestructiveCommands(app()->isProduction())`; secrets stored encrypted (`encrypted` cast), never logged.
- Outbound URLs that users configure (OIDC issuers, webhooks) are SSRF-validated before the request.
- Pages of a signed-in person send `Cache-Control: private, no-store`, including Inertia responses. Encrypt private Inertia history and rotate its key on every session invalidation path. Follow the [shared Inertia session history contract](https://github.com/qiick-io/app-ui/blob/develop/docs/inertia-session-history.md).
- Sign-in forms do not reveal accounts. A password reset request gets the same answer for a known, an unknown and a recently used email, and the mail is sent after the response or from the queue. In SSO-only mode every refused password gets the same answer, and a product's own Fortify callback returns null inside the time box of a wrong password.

## Logging and audit

- Every activity log event type has a label in every shipped locale, enforced by `ActivityEventLabelsTest` for the registry and by the runtime label guard across the Feature suite for events written by application and package code, including event names supplied through variables. Display a human-readable label for an unknown event and log the missing label.
- Every domain model a user can change uses `app/Traits/LogsApplicationActivityTrait.php` (`spatie/laravel-activitylog`: all attributes, only dirty, never empty), excluding secrets (`password`, `two_factor_*`, `remember_token`, key hashes).
- Log names: `default`, `auth`, `settings`, `ai`, plus one per domain area; `ip` and `user_agent` are added to every entry. The activity log is a page behind `can-show-activity-logs`.
- Application logs go to the stock `config/logging.php` channels (`stack` → `single` / `daily`, `stderr` in Docker). Keep personal data and secrets out of log messages.
- Before stable product 1.0, log only the exception class and code for database failures on every path touching personal data. Apply the same rule to handled and unhandled errors, including jobs and CLI. Use the [shared reporting helper](https://github.com/qiick-io/app-ui/blob/develop/docs/logging-and-audit.md#database-errors-on-personal-data-paths) and stop raw exception reporting to downstream loggers and monitoring.
- CSV exports use the shared `CsvExportWriter` template and the rules in [csv-export.md](https://github.com/qiick-io/app-ui/blob/develop/docs/csv-export.md); one writer for every server-side export.

## Realtime

Broadcasting is optional: `BROADCAST_CONNECTION=null` must leave the app fully usable. Events are `app/Events/*Event.php` with `ShouldBroadcastNow` and a stable `broadcastAs()`; channels are `App.Models.User.{id}` (private), `online` (presence) and `<resource>.{id}` (presence when people collaborate), each authorised in `routes/channels.php` with `is_active` checked. Details: https://github.com/qiick-io/app-ui/blob/develop/docs/realtime.md

## Permissions and API scopes

Use the [shared permission and API scope catalogue](https://github.com/qiick-io/app-ui/blob/develop/docs/permission-catalogue.md). Resolve effective permissions with `qiick/laravel-access` and authorize resources in product policies.

On a route that names no organisation, the organisation of an API key comes from its stored record. Never take it from a header or another value the client sends.

## Outbound webhooks

If the product adopts multi-endpoint webhook management, follow the [outbound webhook pattern](https://github.com/qiick-io/app-ui/blob/develop/docs/optional/webhooks.md). Use `qiick/laravel-outbound`, one product-owned event catalogue, and an explicitly registered policy for the package model.

## AI

AI writes are on by default: read and reversible write tools work out of the box (in-app with approval, over MCP with the tool's resource write scope), an env switch turns writes off; destructive and security tools are off by default and approved one call at a time, and security actions never reach MCP. Any valid resource scope opens the enabled MCP surface. Each tool checks the same resource scope as REST and the principal's current permissions at discovery and invocation. Every call is logged; tests fake the agent. Details: https://github.com/qiick-io/app-ui/blob/develop/docs/ai-backend.md

## Operations

- `GET /health/live` (process up, no I/O) and `GET /health/ready` (database, cache and queue reachable, `503` otherwise), outside auth, from `routes/health.php`.
- Every Artisan command of the app is in the `<app>:` namespace (`<app>:install`, `<app>:upgrade`, `<app>:sync-permissions`, `<app>:create-user`).
- Notifications to many people run in the queue: one job per event, dispatched after the commit. It reads people in batches, checks each person's access when it writes, and gives each notification a fixed id made from the event and the person, so a retry never notifies twice. Reference: `NotifyOrganisationUsersJob` in `instituta-core`.
