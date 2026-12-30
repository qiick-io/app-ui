### Fixed

- **Conformance exceptions.** A malformed check id such as `C-999`, `" C11"` or the look-alike `Cſ11`, and an `engines` scope that is not a non-empty list of known engines (`null`, `{"0": "mysql"}`), now fail the suite instead of being ignored or applied on every engine. An expired or unknown exception scoped to MySQL now also fails on PostgreSQL, and the reverse.
