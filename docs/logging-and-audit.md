# Logging and activity log

**Registry:** the activity page is a list page (`page-layout`, `data-table`, `data-table-toolbar`, `user-hover-card`).

**Shared package:** use [qiick/laravel-audit](https://github.com/qiick-io/laravel-audit) and its Spatie integration. Compose the activity log screen from the [list](list-page.md) and [detail](detail-page.md) patterns.

## Activity (audit) log

- `spatie/laravel-activitylog`. Every model a user can create, change or delete uses `LogsApplicationActivityTrait`: `LogOptions::defaults()->logAll()->logOnlyDirty()->dontLogEmptyChanges()`. Models exclude secrets with `->logExcept([...])`: `password`, `two_factor_secret`, `two_factor_recovery_codes`, `remember_token`, key hashes, encrypted settings.
- Log names: `default` (model changes), `auth` (login, logout, failed login: listeners in `AppServiceProvider`), `settings`, `ai` (every tool call and approval), plus one per domain area. `Activity::beforeLogging` adds `ip` and `user_agent`. Successful logins also set `last_login_at` / `last_login_ip`.
- Actions that are not model changes (export, bulk delete, sync) log explicitly with `activity('<area>')->causedBy($user)->performedOn($subject)->withProperties([...])->log('<event>')`.
- Retention: `clean_after_days` 365 by default, pruned by the scheduler; configurable by the operator.
- The activity page (`/admin/activity-logs`, permission `can-show-activity-logs`) filters by user, log name, event and date, and exports CSV. Server exports use the shared `CsvExportWriter` ([csv-export.md](csv-export.md)).

## Application logs

- Stock `config/logging.php`: `LOG_CHANNEL=stack`, `LOG_STACK=single` (bare metal) or `stderr` (Docker), `daily` with `LOG_DAILY_DAYS=14` when the operator wants rotation.
- Log what an operator needs to act: failed jobs, failed external calls (status, host, duration), unexpected states. Context as an array (`Log::warning('…', ['project_id' => …])`), never interpolated.
- Never log secrets, tokens, passwords, full request bodies or personal data beyond an id.

### Database errors on personal-data paths

Before stable 1.0, use class-and-code-only reporting on every database path that reads, writes or removes personal data, including account changes, import, jobs, CLI, export and erasure. Exclude exception messages, SQL, bindings, driver diagnostic arrays, traces and raw exception context from logs and exception monitoring.

Use the product starter's [`PersonalDataDatabaseErrorService`](../standards/templates/product/app/Services/PersonalDataDatabaseErrorService.php). Register its `report` callback before generic Laravel or third-party exception reporters. It logs the class and code under a fixed message and stops normal reporting for database exceptions, including wrapped ones. Keep shared logger context free of personal data. For handled failures, route reporting through the same callback or call the helper where the exception is handled. Test both a caught failure and an uncaught failure with synthetic personal data in the SQL message or bindings, and verify that the log and configured reporters never receive those values.
