# Governance

How decisions about this repository are made (fleet convention F43).

## Roles

- **Maintainer:** owns the roadmap, reviews and merges pull requests, cuts and signs releases, and handles security reports. The maintainer is listed in the repository's `CODEOWNERS` or, without one, is the repository owner.
- **Contributors:** anyone who opens an issue or a pull request. Contributions follow `CONTRIBUTING.md` and the `CODE_OF_CONDUCT.md`.

## Decisions

- Day-to-day changes are decided in their pull request: the maintainer approves and merges.
- A decision that changes a public contract (an API, a configuration key, a migration after 1.0, a fleet standard) is written down first: an issue with the `needs-decision` label, then a dated decision record linked from the pull request that carries it out.
- Fleet-wide rules come from the qiick standards in `qiick-io/app-ui`; a difference in this repository is a documented divergence, never a silent one.

## Becoming a maintainer

A contributor with a record of reviewed contributions can be invited by the maintainer. A new maintainer gets write access, is added to `CODEOWNERS` and is named in this file.

## Continuity

If the maintainer is unavailable for more than 30 days, the qiick-io organisation owners may appoint an interim maintainer to handle security reports and releases. Release signing keys are never shared; an interim maintainer signs with their own key registered on GitHub.

## Regulatory role

<!-- The maintainer's decision under the EU Cyber Resilience Act (F38): a product made available in a commercial activity, free and open-source software with an open-source steward (Art. 24), or a component of the qiick products. -->

## Changes to this document

Changes go through a pull request approved by the maintainer.
