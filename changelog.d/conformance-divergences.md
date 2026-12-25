### Added

- **Conformance exceptions for one engine.** A divergence can name the database engines that need it (`"engines": ["mysql"]`). The check still runs on the others.

### Fixed

- **Conformance suite.** It ignores the exceptions that belong to other checks, such as `fortify-registration`. It stopped with "Unknown conformance check id".
- **Conformance workflow.** It fetches the release tags, so a released product no longer fails C34 for its `add_` and `alter_` migrations.
