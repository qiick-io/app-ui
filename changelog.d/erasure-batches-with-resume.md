### Changed

- Standards: **erasure in batches** ([erasure rule 2](standards/rules/erasure.md#rules), decision of the maintainer 2026-12-24). One transaction per package stays the default. An eraser may commit in resumable batches when one transaction would be too large, under the conditions the rule lists. `laravel-http-basics` is the first package that uses the exception.
