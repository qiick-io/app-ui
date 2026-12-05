# Outbound webhooks

Manage product-owned outbound event subscriptions with `qiick/laravel-outbound`. Administrators can select events, verify delivery to their receiver and inspect recent attempts.

**Use when:** administrators configure independently managed outbound endpoints.

**Skip when:** a product has one install-wide alert destination. Keep the existing Integrations control until an explicit migration to multiple endpoints changes its ownership, subscriptions and delivery history.

**Registry:** `webhook-endpoints`, `secret-once-dialog`, `filter-bar`, `page-empty-state`. **Playground:** `#/webhook-endpoints`.
**Seen in:** Signaculum Settings → Instance → Webhooks. The registry owns the shared UI; the product remains the reference for persistence and event dispatch.

## Rules

- Declare the endpoint model (`single-alert-endpoint` or `multi-endpoint-admin`) and perimeter (instance or a named product scope) in the product's `docs/webhooks.md` and adoption notes. Put instance-level endpoints under **Settings → Instance → Webhooks**, with the `webhooks` nav ID. Put scoped endpoints in their owner's settings. Route and query authorization must enforce the same perimeter.
- Show a `FilterBar` below the page header and **Create webhook** on the header's right. Use `WebhookEndpointTable` for the endpoint URL, subscriptions, status and row actions. Use `PageEmptyState` for first use and the filter bar's no-results state for an unmatched search.
- Open `WebhookEndpointDrawer` for create and edit. Order the fields Endpoint URL, Events and Active. The product supplies localized event labels, values, callbacks and validation errors. The URL is text on the list and an input in the drawer. Keep validation errors by their fields. Editing preserves the signing secret.
- On issue or explicit rotation, pass the newly issued secret from one-time flash to `SecretOnceDialog`. Drop local copies on acknowledgement; keep it out of Inertia history, list resources, caches visible to other actors, and logging. Expose plaintext only to the operator who issued it, once, in the issuing flow. A lost secret needs rotation. Archive or delete actions, where offered, use the shared destructive confirmation and a policy.
- **Send test delivery** acts on the selected active endpoint. Queue the test and show that it was queued. The history shows its actual outcome when known. Expand the endpoint row for its **five newest deliveries** (newest first) with event type, time, status and optional HTTP status. Show a no-deliveries state. Add a separate paginated delivery list only when the product requires more history.
- Add `outbound-webhooks` to `patterns` and the four named items to `requiredItems` in `qiick-standards.json`. Registry drift covers the shared files. The settings manifest drift checks the instance entry's placement.

## Keyboard and accessibility

Use the shared right drawer and labelled fields. The history toggle exposes its expanded state. Row actions stay visible, have accessible names and tooltips, and are reachable by keyboard. Use the existing drawer focus behavior and return focus to the initiating record action or **Create webhook** after acknowledging a secret. Announce a queued test and subsequent failure without moving focus.

## i18n

Merge `webhooks.*` and `secretOnce.*` keys. Supply localized event labels from the catalogue. Keep persisted event names and status values stable, and format delivery timestamps in the app's display zone.

## Backend

**Ownership.** The product owns one string-backed event enum and its documentation. Reuse an existing outbound enum if it already owns the wire names, such as Excubia's `AlertEventEnum`. The user may subscribe only to catalogue entries exposed in the selected perimeter. Document each event name, emission trigger and public payload in the product's `docs/webhooks.md`. Reserve `webhook.test` for synthetic delivery, outside the subscription picker. Backing values and payload shapes are wire contracts.

**Write path.** A typed FormRequest calls a product action for endpoint and subscription writes. Register the product's `WebhookEndpointPolicy` for `Qiick\\Outbound\\Models\\WebhookEndpoint` explicitly with `Gate::policy`. Gate list and history with `can-show-webhooks` and mutations, rotation and test delivery with `can-manage-webhooks`. An admin needs both abilities to use the full screen. Scope public UUID binding and queries before returning an endpoint. Preserve existing permission wire values through an explicit policy mapping when adopting in a released product.

**Delivery.** Use package endpoints, subscriptions, delivery and attempt storage, `SecretRotator`, URL policy and scheduler. Persist subscriptions and issue the signing key atomically. Use the configured HTTPS and SSRF guard at save and again at send through the pinned transport. Dispatch normal events through the package's `WebhookDeliveryCoordinator::dispatch()` with the correct organisation and product scope. Preserve the package envelope and signing headers. Never include a receiver's raw response in history or audit. Audit creation, edits, rotation, deletion and test requests with public IDs and safe summaries.

**Test one endpoint.** The current public coordinator `dispatch()` fans out to subscribers. Use a separate `SendWebhookTestDeliveryAction` and queued job that target the selected endpoint by public ID. Persist a pending test summary, queue after commit, and recheck the selected endpoint is active and in the original perimeter before sending. Cancel the test if its destination changed while queued. Build a synthetic `WebhookMessage` with a fresh ID, the reserved `webhook.test` type and an empty data object. Resolve the current signing set with the package's `WebhookSecretResolverContract::signingSetFor()`, sign the exact serialized body with `StandardWebhookSigner`, and send it through `PinnedHttpClient` with the endpoint's URL guard options, package timeouts and redirects disabled. Keep a single test attempt's redacted outcome with the endpoint and merge it into the same five-item history. Rate-limit manual tests and atomically claim each pending test before sending. If the worker exits before recording an outcome, mark the stale test as failed with no HTTP status and an unknown outcome and let the operator start a fresh test. A test failure never changes the endpoint's normal-delivery streak. Run package delivery and test-summary pruning to the same retention policy.

**Routes and reads.** Use settings routes behind session and CSRF protection for writes, including `POST settings/instance/webhooks/{webhook}/test`; scaffold PHP routes before running `php artisan wayfinder:generate` and importing their TypeScript exports. When an authenticated admin REST API is exposed, use `GET /api/v1/webhooks`, `GET /api/v1/webhooks/{webhook}` and `GET /api/v1/webhooks/{webhook}/deliveries` with the `webhooks:read` scope and policy. Document them in OpenAPI. The read resource exposes public ID, sanitized destination host, subscription types, active status, timestamps and redacted delivery summaries. Full endpoint URLs are available only in the authorized settings UI. Omit query parameters, headers, bodies, signing material and internal IDs from REST/MCP read resources.

If the product exposes MCP, `list-webhooks` uses that same paginated query and redacted resource under `can-show-webhooks`. A key needs both `mcp:read` and `webhooks:read`; use the product's authenticated actor and perimeter. Keep create, edit, secret issuance, test delivery and redelivery off MCP and out of the read routes.

**Tests.** Prove policy and tenant isolation on every surface, redaction and one-time secrets, validated event subscriptions, a test targeting only the selected endpoint (even with several subscribers), and bounded newest-first history. Fake the transport. Verify keyboard interaction, validation and the one-time dialog in both themes.

**Sources:** [Signaculum's webhook settings](https://github.com/qiick-io/signaculum-core/blob/develop/resources/js/pages/settings/instance/webhooks.tsx), [Signaculum's webhook resource](https://github.com/qiick-io/signaculum-core/blob/develop/app/Http/Resources/WebhookResource.php), [Laravel Outbound public API](https://github.com/qiick-io/laravel-outbound/blob/develop/docs/public-api.md).
