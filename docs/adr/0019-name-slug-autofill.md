# 0019. Name → slug autofill on create forms

- Status: accepted
- Date: 2026-12-16
- Deciders: the maintainer
- PR: https://github.com/qiick-io/app-ui/pull/471

## Context

Instituta's "New product" drawer left the slug empty while the name was filled, so create failed with "The slug field is required." Client and source create forms already derived the slug; the product drawer did not. Signaculum had a local `useSlugAutofill`, Externa a local `slugify`, Excubia derived the project slug only on the server. Without a shared helper, each product invented a slightly different algorithm.

## Decision

Ship `@qiick/slugify` (ASCII slug matching Laravel `Str::slug`) and `@qiick/use-slug-autofill` (fill from name until the user edits the slug). Document the rule in `docs/forms.md` and `standards/rules/ui.md` hard rule 23. Products install both items on every create form that has name + slug; the server may fill an omitted slug with `Str::slug($name)` in `prepareForValidation()`.

## Alternatives rejected

- Keep per-product helpers: algorithms drift (`@` → `at`, accent handling, max length).
- Server-only derivation with a hidden slug field: users cannot override a bad suggestion before submit.
- Auto-unique suffix on the client: uniqueness stays a server concern with a clear validation message.

## Consequences

Products replace local `slugify` / `use-slug-autofill` copies with the registry items after the next app-ui pin. Instituta wires the product drawer; Externa keeps `slugifyInput` + manual flag for collection keys; Excubia keeps server-side project slug derivation and can reuse `slugify` for colour preview.
