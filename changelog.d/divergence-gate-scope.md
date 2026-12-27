### Fixed

- **Conformance exceptions.** A malformed check id such as `C-999` and an `"engines": null` scope now fail the suite instead of being ignored or applied on every engine. An expired or unknown exception scoped to MySQL now also fails on PostgreSQL, and the reverse.
