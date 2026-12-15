# Security headers

**Shared package:** use [qiick/laravel-http-basics](https://github.com/qiick-io/laravel-http-basics) and its security headers middleware in the web group. Its nonce CSP is the starting point for new products.

- Applied to `web` responses only; `api/*` and GraphQL are skipped. `SECURITY_HEADERS_ENABLED=false` turns them off for a proxy that sets its own.
- Headers and defaults (each overridable by env, except HSTS where the package keeps literals — see below):

| Header                       | Default                                                                |
| ---------------------------- | ---------------------------------------------------------------------- |
| `X-Content-Type-Options`     | `nosniff`                                                              |
| `X-Frame-Options`            | `DENY` (`SECURITY_X_FRAME_OPTIONS`)                                    |
| `Referrer-Policy`            | `strict-origin-when-cross-origin`                                      |
| `Permissions-Policy`         | `camera=(), microphone=(self), geolocation=(), payment=(), usb=()`     |
| `Content-Security-Policy`    | set only if the response has none; `SECURITY_CSP` replaces it verbatim |
| `Strict-Transport-Security`  | `max-age=31536000` on HTTPS in production (**F56**; see below)         |

- Default CSP: `default-src 'self'`; `script-src 'self' 'unsafe-inline' 'unsafe-eval'` plus the Vite dev origin in local; `style-src 'self' 'unsafe-inline'`; `img-src 'self' data: blob: https:` plus the files disk origin; `font-src 'self' data:`; `connect-src 'self' ws: wss: http: https:` (Reverb, AI streaming); `media-src 'self' blob:`; `worker-src 'self' blob:`; `frame-ancestors 'none'`; `base-uri 'self'`; `form-action 'self'`; `object-src 'none'`. A product adds origins it needs in `config/security.php`, never `*`.
- **HSTS (F56).** Every product sends `Strict-Transport-Security: max-age=31536000` on production HTTPS: one year, no `includeSubDomains`, no `preload`. Prefer the app header by default (`qiick/laravel-http-basics`: `config/http-basics.php` → `security.hsts.max_age_seconds = 31536000`; own middleware: the same value on secure requests). A host-level header (Laravel Cloud response headers, reverse proxy, Cloudflare) is acceptable when the app header is off; never both with different values. `preload` is a one-way choice for the whole domain — only the maintainer decides it. Decision: [`docs/adr/0001-hsts-one-year-without-preload.md`](adr/0001-hsts-one-year-without-preload.md). Rule text: [`standards/rules/operations.md` F56](../standards/rules/operations.md#f56-http-strict-transport-security).
- A feature test asserts the browser defense headers on a web page (and HSTS on HTTPS when the app owns it) and their absence on `/api/v1` where that applies.

> **Warning — strict nonce CSP behind Cloudflare.** When `laravel-http-basics` enforces its strict nonce CSP, turn off every Cloudflare feature that injects or rewrites scripts: Rocket Loader, Email Address Obfuscation, Zaraz / auto-injected analytics and Mirage. They strip `type="module"` and the nonce from the app's script tags, and pages render blank. After deploy, inspect the login page's script tags and confirm they still carry both. Real incident: Excubia, 2026-11-29.
