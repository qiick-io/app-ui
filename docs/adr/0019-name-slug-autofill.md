# 0019. Name → slug autofill on create forms

- Status: accepted
- Date: 2026-12-16
- Deciders: the maintainer
- PR: https://github.com/qiick-io/app-ui/pull/471

## Context

Instituta's "New product" drawer left the slug empty while the name was filled, so create failed with "The slug field is required." Client and source create forms already derived the slug; the product drawer did not. Signaculum had a local `useSlugAutofill`, Externa a local `slugify`, Excubia derived the project slug only on the server. Without a shared helper, each product invented a slightly different algorithm.

## Decision

Ship `@qiick/slugify` (exact Laravel `Str::slug` parity via the locked voku/portable-ascii `en` map) and `@qiick/use-slug-autofill` (fill from name until the user edits the slug; depends on `@qiick/slugify`). Document the rule in `docs/forms.md` and `standards/rules/ui.md` hard rule 23. Products install both items from the registry pin on every create form that has name + slug. The server fills with `Str::slug($name)` in `prepareForValidation()` only when the `slug` key is omitted.

## Alternatives rejected

- Keep per-product helpers: algorithms drift (`@` → `at`, accent handling, max length).
- NFD-only client transliteration: diverges from portable-ascii (`Straße`, Cyrillic, `@` padding).
- Server-only derivation with a hidden slug field: users cannot override a bad suggestion before submit.
- Auto-unique suffix on the client: uniqueness stays a server concern with a clear validation message.
- Rewriting an explicit blank or invalid slug on the server: bypasses validation; omitted-only keeps the contract clear.

## Consequences

Products bump the `@qiick` pin and install the registry items — no host-copy algorithms. Instituta wires the product drawer; Externa keeps `slugifyInput` + manual flag for collection keys (legacy underscores stay untouched until edited); Excubia reuses `slugify` for colour preview so the swatch matches the saved project.
