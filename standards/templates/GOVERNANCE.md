# Governance

How decisions about this repository are made (fleet convention F43). This file is fleet policy for the repository.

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

**Current CRA classification (decision 2026-12-10, F57).** The publisher of qiick releases is a natural person. Nothing is monetized in the European Union under the current distribution model. This repository therefore distributes **non-commercial free and open-source software outside the CRA product-on-the-market scope** (Regulation (EU) 2024/2847 Art. 2(1), Art. 3(23) and recital 18). An open-source steward under Art. 24 must be a legal person (Art. 3(14)); that regime does not apply while the publisher remains a natural person.

**What still applies.** Vulnerability handling follows F19, F38 and F41 in every case. If a release later falls under the manufacturer regime, the repository maintainer reports under Art. 14 (early warning within 24 hours, notification within 72 hours, to the coordinating CSIRT and ENISA through the Single Reporting Platform); the final vulnerability report is due within 14 days after a corrective or mitigating measure is available; the final incident report within one month after the 72-hour notification. There is no deputy yet. If a legal person later provides sustained support as an open-source steward, Art. 24(3) can extend Art. 14(1), (3) and (8) in its specified circumstances.

**Revisit.** Revisit this classification when anything becomes monetized in the EU, when paid EU distribution starts, or when a legal entity is created for the publisher.

## Changes to this document

Changes go through a pull request approved by the maintainer.
