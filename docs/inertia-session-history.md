# Private Inertia session history

Serve sensitive authenticated pages and their Inertia responses with `Cache-Control: private, no-store`. Enable Inertia history encryption for every response containing private props, or use the global encryption setting. Avoid putting credentials, secrets and step-up proofs in remembered state. [Inertia history encryption](https://inertiajs.com/docs/v3/security/history-encryption)

Rotate the history key whenever the session is invalidated. Cover sign-out, account deletion, session revocation, lockout after failed identity confirmations and OIDC logout. After invalidating the current browser session and regenerating its CSRF token, call `Inertia::clearHistory()` before returning or redirecting to the next Inertia page. The redirected page must receive the clearing flag. For a terminal client response that cannot render another Inertia page, clear with `router.clearHistory()` before navigating away.

A revocation from another device or an OIDC back-channel request cannot reach the affected tab synchronously. Invalidate the affected session on the server. Every affected tab must rotate its key upon receiving invalidation or before it can restore a private entry. The starter's `resources/js/lib/private-inertia-history.ts` guard clears the key before restoring private history and reloads the destination through the server, including on cross-document Back or Forward. For the built-in browser page cache it hides the page before it can be cached and reloads on restoration. Register it once in the browser entry point, before `createInertiaApp()`:

```ts
import { router } from '@inertiajs/react';
import { installPrivateInertiaHistoryGuard } from './lib/private-inertia-history';

installPrivateInertiaHistoryGuard(() => router.clearHistory());
```

With this guard, Back and Forward to an encrypted entry reload its URL. Keep navigation state that must survive a reload in the URL or in an authorized server-side draft. A product that preserves soft history navigation must check its live session before decrypting or displaying a private entry, including cached documents.

Browser-test each invalidation path by visiting a private page, invalidating the session, and using Back to prove no private content appears and the old history key no longer works. For remote revocation and OIDC back-channel logout, keep a second tab open, invalidate it from outside the tab and attempt Back before performing any navigation in that tab.
