# Notifications and messages

Two surfaces, one for the moment and one that lasts:

- **Toasts** react to what is happening now. They are gone after 3 to 5 s.
- The **notification centre** (bell and drawer) keeps what happened while the user was elsewhere: a failed background job, a new message, an alert. A notification stays until it is read.

When something deserves both (a background job finished while the user is on the page), the server stores the notification and the page may also show a toast; never only a toast for something the user must still see later.

## Toasts

**Registry items:** `@qiick/sonner` (the shadcn `sonner` Toaster) and `@qiick/toast` (`lib/toast.ts`, `lib/live-announcer.ts`).

The toasts have two channels, the same split as antd's `message` and `notification`:

| Channel      | Call                                               | Where                        | Look                                                             | Time |
| ------------ | -------------------------------------------------- | ---------------------------- | ---------------------------------------------------------------- | ---- |
| Message      | `toast.success()`                                  | Top centre, below the header | Small, plain, green icon, no close button                        | 3 s  |
| Notification | `toast.error()`, `toast.warning()`, `toast.info()` | Top right, below the header  | Status colour (background and border), status icon, close button | 5 s  |

- A **message** confirms what the user just did ("Saved", "Copied", "Invitation sent"). One short line, no description.
- A **notification** tells the user something they have to read: a failure, a risk, news. A title and, if needed, a one-line `description` that says what to do.
- Both sit below the 4rem header (`offset`), so they never cover the header actions.
- A toast with an `action` (for example Undo) stays until it is closed, so the action can be reached with the keyboard; a success message with an action gets a close button.
- Errors are also announced assertively to screen readers (`lib/live-announcer.ts`); the others stay polite.
- Colour never carries the meaning alone: every notification has its icon and its text.

### Not a toast

- **Form validation** errors go under the field (`Field` / `FieldError`), not in a toast: the user has to see them next to what they have to fix. A toast is for a submit that failed for another reason (server error, conflict).
- **Long or blocking** content (a destructive confirmation, a choice) is a dialog. See [destructive-actions.md](destructive-actions.md).
- **State of the page** (a disabled feature, a missing setting) is an `Alert` in the page, not a toast.
- A routine [Settings save](settings.md#form-sections) can use the sticky bar's inline **Saved** status as its only success signal.

### Banners (page-level Alert)

Page-level **Alert** is for durable conditions on this screen (misconfiguration, read-only mode, partial outage): one banner, dismissible only when the condition can be ignored for the session, never for flash success.

### Copy to clipboard

Always `copyTextToClipboard` / `copyTextWithFeedback` from `@qiick/clipboard`. On success: `toast.success` with one word (“Copied”) **or** a transient control label for secret dialogs that already announce in a live region — pick one surface, not both. On failure: keep text selected, announce failure, never claim success.

### In an app

Mount the Toaster once, in `app.tsx`, with the app's resolved appearance:

```tsx
<Toaster theme={resolvedAppearance} />
```

Import `toast` from `@/lib/toast` everywhere else, never from `sonner`. Position, offset, duration, colours and the close button come from the item; do not pass them in `app.tsx`.

Mount one consumer for redirect flash messages in the app layout. Route success, error and warning through the corresponding `@qiick/toast` channel. Consume each delivery once, including across rerenders and history restoration. Use the flash delivery or operation identity so two separate operations with identical text both announce.

Source: externa-core `components/ui/sonner.tsx`, `lib/toast.ts`, `lib/live-announcer.ts` (the same in Excubia), on the shadcn `sonner` component.

## Notification centre

**Registry item:** `@qiick/notifications`. **Playground:** `#/notifications` and `#/notifications/dark`.

### Rules

- **Bell:** a sidebar menu item (bell icon, "Notifications") with the red unread badge (`SidebarUnreadBadge`, capped at 99+). The badge is vertically centred with the label. It sits in the **sidebar footer**, right above the user menu, as externa-core and instituta-core have it. The ⌘K search lives in the page header since v0.9.0, so the sidebar header keeps only the logo. In the icon-only sidebar it stays an icon with the badge on the top-right corner of that icon, not centred over it.
- **Drawer:** a right `Sheet` with `sm:max-w-md`. Put the compact All / Unread toggle on the left and the ghost Mark all as read action with `CheckCheck` on the right. Show newest first under Today, Yesterday and Earlier in the account's IANA time zone.
- **Item:** an outlined `Item` with status-tinted `ItemMedia`, a title, an unread dot, a body clamped to two lines and a relative timestamp. Render `<time dateTime={iso} title={formatDateTime(iso, undefined, language, timeZone, preferences)}>` so the wire instant and the account-formatted absolute time stay available. Put a labelled `HeaderIconButton` (`Check` or `MailOpen`) on the title row. Offer Mark as unread when the source has that endpoint.
- **Navigation:** link directly to the entity, with a chevron for Inertia navigation and `ArrowUpRight` or `Download` for documents. Use `isDocumentLink` for destinations that need a native navigation and `isDownload` for a same-origin download. Linked unread items optimistically mark themselves read and close the drawer on activation. A failed write restores the item and count and shows `toast.error`.
- **Loading and history:** append older pages with Load more. The Unread filter applies to loaded pages and lets the user continue looking for older unread items. Use compact `Empty` for an empty history and Show all for an empty Unread view. A recoverable failure uses `PageLoadState` with Retry on the failed page. A failed append keeps the pages already loaded.
- **Repeated events:** for noisy types such as `sync_finished`, coalesce same-day events for the same recipient, type and subject into an unread backend notification. Keep the latest result, the number of occurrences and the entity link. A product that preserves individual events may show an expandable summary with the same grouping. The drawer deduplicates overlapping pages by notification ID.
- **Without realtime** the badge comes from a shared Inertia prop, so it updates on every navigation. **With realtime** (Reverb, `docs/realtime.md`) the app passes `subscribe`, and the badge and the open list update live.
- **Sound:** off by default; a user preference ("Sound for notifications", with a test button calling `playTestSound()`). It plays only for live notifications, with the drawer closed and the tab visible.
- **Screen readers:** the bell's label carries the count ("Notifications, 3 unread"); a rise is announced politely once (debounced over bursts) when the drawer is closed.

### In an app

```tsx
// lib/notifications.ts: create the source once, with the app's routes (Wayfinder or URLs).
export const notificationsSource = createNotificationsSource(
    {
        index: notifications.index(),
        unreadCount: notifications.unreadCount(),
        read: notifications.read(),
        unread: notifications.unread(),
    },
    toNotificationItem, // the app's mapping: icon, title, body, link per type
);

// app-sidebar.tsx, in <SidebarFooter> above the user menu
const subscribe = useCallback(
    (onNotificationCreated: () => void) => {
        if (!isRealtimeEnabled(realtime)) {
            return () => undefined;
        }

        const channel = ensureEcho(true)?.private(`App.Models.User.${user.id}`);
        const event =
            '.Illuminate\\Notifications\\Events\\BroadcastNotificationCreated';
        channel?.listen(event, onNotificationCreated);

        return () => channel?.stopListening(event);
    },
    [realtime, user.id],
);

<NotificationsBell
    source={notificationsSource}
    unreadCount={notificationsProp.unread_count}
    subscribe={subscribe}
    isSoundEnabled={notificationsProp.sound_enabled}
    timeZone={user.timezone}
    dateTimePreferences={accountDateTimePreferences}
/>;
```

Create the source once (module scope or `useMemo`) and keep `subscribe` stable (`useCallback`): a new one re-subscribes. Anything else in the app that changes read state calls `notifyNotificationsUpdated()`, and the bell re-reads the count.

Pass the account IANA zone from `auth.user.timezone` and optional display preferences when mounting the bell. If the mapper formats dates within a notification body, supply the same preferences to it. An unset or obsolete account zone uses the browser zone. Merge the `notifications.*` and `pageLoad.*` keys from the registry locales.

### Payload and copy contract

Each database notification stores a snake_case `data.type`, its entity identifiers and display names, numeric counts, RFC 3339 instants, and a deep-link `data.url` when a related view exists. Persist structured facts so an old notification can be translated in the current locale. `createNotificationsSource(endpoints, toItem)` requires a mapper: it never defaults to raw `data.title` / `data.body`. For an unknown type, return localized generic copy (or `unknownNotificationItem`, which leaves the title empty so the row shows `notifications.untitled`). The deprecated `defaultNotificationItem` remains only for migrating callers that still store title and body on the server.

Each product documents a matrix of its database notification types and provides a typed `toNotificationItem` mapping. Use `satisfies Record<DatabaseNotificationType, NotificationMapper>` for exhaustiveness and a contract test comparing the mapping keys with the types emitted by the backend. A title names the event and its subject. The body is one actionable or factual sentence. Validate the received fields and map statuses, reasons and event codes through an explicit allowlist of translation keys. Use the localized generic title or reason when a type or field is unknown. Notification `link` values must be same-origin relative paths; the row refuses external origins.

| Backend type                                                               | English title                     | Body and translation rules                                                                                                                                          | Destination                                             |
| -------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `sync_finished`                                                            | Sync finished: {{name}}           | `body_one`: “{{count}} item indexed.”, `body_other`: “{{count}} items indexed.”                                                                                     | Source detail or repositories filtered by source ID     |
| `sync_failed`                                                              | Sync failed: {{name}}             | Map known reasons to translation keys. For example, “Authentication failed. Update repository credentials.” Fall back to “Check repository settings and try again.” | Source detail or credentials                            |
| `api_key_expiring`                                                         | API key expiring: {{name}}        | “Expires {{formattedDate}}.” Format the expiry instant with `formatDateTime` and account preferences.                                                               | `/settings/api-keys`                                    |
| `git_credential_expiring`                                                  | Git credential expiring: {{name}} | `body_one`: “Expires in {{count}} day ({{host}}).”, `body_other`: “Expires in {{count}} days ({{host}}).”                                                           | `/settings/instance/integrations`                       |
| `proposal_opened`, `proposal_resolved`, `gap_reported`, `freeze_activated` | Localized event and subject       | Map proposal status and freeze reasons to localized phrases.                                                                                                        | Proposal, gap or affected source                        |
| `alert`, `file_zip_ready`, `item_approval`                                 | Localized event and subject       | Map the alert event and approval state. Use action-specific copy for an available archive.                                                                          | Filtered findings, authorized download or affected item |

Use the base key with `{ count }` at the i18next call site. Add every CLDR category required by each locale, including Italian `_many` where applicable. Keep equivalent keys and interpolation placeholders in English, Italian and German. Map unknown reason codes to a known fallback key before translation. For example:

```ts
const syncFailureReasonKeys = {
    authentication_failed: 'notifications.reasons.authenticationFailed',
    source_unavailable: 'notifications.reasons.sourceUnavailable',
} as const;

const reasonKey =
    typeof payload.reason === 'string' &&
    Object.hasOwn(syncFailureReasonKeys, payload.reason)
        ? syncFailureReasonKeys[
              payload.reason as keyof typeof syncFailureReasonKeys
          ]
        : 'notifications.reasons.syncFailed';

const failureBody = t(reasonKey);
const successBody = t('notifications.types.syncFinished.body', { count });
```

### Backend contract

Use Laravel database notifications (`php artisan make:notifications-table`, the `Notifiable` trait on `User`). Each notification's `toArray()` returns the structured payload described above.

| Route (name)                                        | Request                              | Response                                                                                            |
| --------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `GET /notifications` (`notifications.index`)        | `?page=`                             | `{ data: [{ id, type, data, read_at, created_at }], meta: { current_page, last_page } }`, 20 a page |
| `GET /notifications/unread-count` (`…unread-count`) |                                      | `{ count }`                                                                                         |
| `POST /notifications/read` (`notifications.read`)   | `{ ids: uuid[] }` or `{ all: true }` | `{ unread_count }`                                                                                  |
| `POST /notifications/unread` (`…unread`), optional  | `{ ids: uuid[] }`                    | `{ unread_count }`                                                                                  |

- One `NotificationController` (four methods, thin), with `Mark*Request` form requests validating `ids.*` as `uuid`. Every query goes through `$request->user()->notifications()` / `unreadNotifications()`, so a user only ever reads or changes their own rows.
- `createNotificationsSource()` also accepts paginator metadata at the response root. Existing custom sources can keep `fetchNotifications()`; implement `fetchNotificationsPage(page)` to return `{ items, nextPage }` for Load more.
- Times are RFC 3339 instants in UTC (`toIso8601String()` with `app.timezone=UTC`, F53).
- **Shared Inertia prop** (`HandleInertiaRequests`): `notifications: { unread_count }` for the badge, plus the user's sound preference.
- **Realtime** (optional): notifications go `via` `database`, plus `broadcast` only when `broadcasting.default` is a real driver (not `log` / `null`), sent with `->onConnection('sync')` so no queue worker is needed for the live update. The private channel is `App.Models.User.{id}` (`routes/channels.php`, the user's own id only); the client listens for `.Illuminate\Notifications\Events\BroadcastNotificationCreated`.
- Prune old rows on a schedule (for example 30 days), so the table does not grow forever.

Source: externa-core `components/notifications/notifications-bell.tsx`, `notifications-drawer.tsx`, `components/sidebar-unread-badge.tsx`, `lib/notifications-api.ts`, `lib/notification-sound.ts`; `app/Http/Controllers/NotificationController.php`, `app/Notifications/Concerns/BroadcastsWithDatabaseTrait.php`, `routes/web.php`, `routes/channels.php` (PHP, repo root).
