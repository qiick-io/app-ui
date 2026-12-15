# 0001. HSTS one year without preload

Date: 2026-12-15

## Context

Products disagreed on where `Strict-Transport-Security` came from. The standards pack said HSTS belonged only on the reverse proxy, so the app never set it. Excubia then started sending `Strict-Transport-Security: max-age=31536000` from the app through `qiick/laravel-http-basics` (excubia-app #742). Instituta production reached the same header from a Laravel Cloud environment response-header setting (one year, no `includeSubDomains`, no `preload`), because its config still left HSTS to the proxy. Self-hosted installs and products that never configured the edge could therefore ship without HSTS, or with a different value than Excubia's production.

## Decision

Luca, 2026-12-15: every qiick product sends `Strict-Transport-Security: max-age=31536000` in production over HTTPS, without `includeSubDomains` and without `preload`. Prefer the app header by default (works on any host). A host-level header is acceptable when the app header is off. Never send both with different values. Adding `preload` remains a maintainer-only decision.

Fleet rule: **F56** in [`standards/rules/operations.md`](../../standards/rules/operations.md#f56-http-strict-transport-security). Product guidance: [`docs/security-headers.md`](../security-headers.md).

## Alternatives rejected

- **`preload`.** HSTS preload is effectively one-way for the whole domain and its subdomains once submitted to browser preload lists. Rejected for the fleet default; only Luca decides preload for a domain.
- **`includeSubDomains`.** Would force every subdomain of a product hostname onto HTTPS with the same policy, including ones the product does not control. Rejected for the default; a future maintainer decision can add it per hostname if needed.
- **Proxy-only (previous standard).** Leaving HSTS solely to the reverse proxy or platform meant the header was easy to forget on a new host, differed between Excubia (app) and Instituta (Laravel Cloud), and failed for operators who terminate TLS without copying an edge recipe. Rejected as the sole approach; the app default is the portable baseline, with host-level still allowed when the app is explicitly off.

## Consequences

- New and existing products align on one year without subdomain or preload directives.
- Products on `laravel-http-basics` set `security.hsts.max_age_seconds` to `31536000` (or `0` when the host sends the same value).
- Products with a hand-rolled `SetSecurityHeadersMiddleware` either send the same header on secure requests or document a host-level setting in `docs/runbooks/deploy.md` and keep the app off.
- Follow-up product PRs are expected where the app still says “HSTS belongs on the reverse proxy” and neither layer is proven.

## Relations

- Implements Team Leader HSTS fleet-rule item (2026-12-15).
- Supersedes the “HSTS is the reverse proxy's job; the app never sets it” line in earlier `docs/security-headers.md` / backend security notes.

[Implementation PR](https://github.com/qiick-io/app-ui/pull/462)
