### Added

- **Engineering conventions.** The standards now cover 18 topics that each repo had solved on its own, among them queue retries, CSV exports, large tables, password reset answers and mutation shards (decision of the maintainer, 2026-12-26). They extend existing rules: [conventions](standards/rules/conventions.md) (F3, F8, F9, F12, F18), [backend](standards/rules/backend.md), [checks](standards/rules/checks.md), [erasure](standards/rules/erasure.md), [users](standards/rules/users.md), [supply chain](standards/rules/supply-chain.md), [sensitive actions](docs/sensitive-actions.md) and [empty states](docs/empty-states.md). No check changed.
- **Laravel Octane.** Every package works under Octane, and no product has to run it ([F4](standards/rules/conventions.md#f4-no-static-state)).
- **`@internal`.** A product never uses a package class marked `@internal` ([F12](standards/rules/conventions.md#f12-the-same-files-in-every-package)).

### Upgrade notes

- Run the standards sync after raising the pin. It updates the pages under `docs/agents/`.
