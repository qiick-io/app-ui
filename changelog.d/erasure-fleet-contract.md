### Changed

- **Erasure standard.** Rows are selected by stored links (causer, subject, owner, `created_by`, `revoked_by`), never by searching content; structured scrubbing and whole-token matching apply only inside the selected rows. Only a verified email, a validated recorded IP and public UUIDs are search keys; `$identifiers` no longer carries usernames or display names. Adds a product review checklist and names `qiick/laravel-api-keys` `v1.0.0-rc.10` and `qiick/laravel-audit` `v1.0.0-rc.13` ([erasure.md](standards/rules/erasure.md#selecting-rows-and-search-keys)).
- **Erasure suite.** The eraser now receives only `ErasurePerson::searchKeys()` (verified email and recorded IP) as `identifiers`. E6 also proves that a colleague whose rows hold the person's username, display name and an unverified address (seeded in the person's rows too) is left unchanged. Outside personal columns, E3, E3b and E12 look only for structured seeded values and for the search keys and UUIDs as whole tokens (with the mailbox and IPv6 boundaries of laravel-audit `1.0.0-rc.13`), so a name, a longer mailbox or a longer IPv6 address in free text no longer fails them.

### Upgrade notes

- Re-sync the standards: `docs/agents/erasure.md` and `tests/Erasure/` change. A package fixture keeps working as it is; an eraser that matched rows by username or display name now fails E6.
