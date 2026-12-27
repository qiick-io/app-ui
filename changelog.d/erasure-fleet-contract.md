### Changed

- **Erasure standard.** Rows are selected by stored links (causer, subject, owner, `created_by`, `revoked_by`), never by searching content. Only a verified email, a validated recorded IP and public UUIDs are search keys; `$identifiers` no longer carries usernames or display names. Adds a product review checklist and names `qiick/laravel-api-keys` `v1.0.0-rc.10` and `qiick/laravel-audit` `v1.0.0-rc.13` ([erasure.md](standards/rules/erasure.md#selecting-rows-and-search-keys)).
