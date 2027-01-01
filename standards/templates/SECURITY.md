# Security policy

## Supported versions

| Version                   | Security fixes                                       | Supported until                             |
| ------------------------- | ---------------------------------------------------- | ------------------------------------------- |
| `X.x` (latest major)      | Yes, as a patch release                              | 6 months after the next major version ships |
| Latest pre-release        | Fixed in the next pre-release (not a supported line) | none                                        |
| Older versions, `develop` | No: upgrade to the latest stable release             | ended                                       |

<!-- When a new major ships, add a row for the previous one: "Yes, security fixes only" and its end date (YYYY-MM-DD). -->

One major line supports several Laravel versions for as long as that is easy: today Laravel 12 and 13. Laravel 14 is added in a minor release when it ships. When keeping the oldest Laravel version becomes a burden, a new major version requires a newer one. There are never two full lines.

The current major version gets every fix. When the next one ships, the previous major version gets security fixes only, for 6 months and never past the end of [security support](https://laravel.com/docs/releases#support-policy) of the newest Laravel version it supports. The table then gives that end as a calendar date, which is never moved to an earlier day.

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private vulnerability reporting: **Report a vulnerability** on this repository's **Security** tab. We acknowledge a report within 72 hours and agree a disclosure date with you.

## Security updates

For exploitable findings in public releases, including public betas, we work in the advisory's temporary private fork from the base authorized in the advisory. The fix is integrated into `develop` at the authorized disclosure step. Low findings and hardening use the normal pull request workflow. Public dependency advisories with an upstream fix use the dependency security pull request workflow in `CONTRIBUTING.md`.

A fix using the advisory channel ships free of charge as a separate security release: a patch on every supported line, never bundled with new features, with a `Security` entry in the CHANGELOG. Every such fix is published in a GitHub security advisory with a CVE ID, requested from GitHub before the advisory is published, so the GitHub Advisory Database, Dependabot and `composer audit` / `npm audit` tell operators. Watch this repository's releases and security advisories to hear of a fix the day it ships. A finding that spans several qiick repositories is coordinated in each one's advisory; the CVE counting rules decide the IDs (one per vulnerability, so a flaw in a shared package keeps one CVE that lists every affected package).

Every release attaches a CycloneDX SBOM and a source archive with build provenance, verifiable with `gh attestation verify`.

## What we treat as critical

<!-- Name this repository's critical areas: authentication, tokens and keys, tenant isolation, … -->

## Release integrity

Release tags are signed by the maintainer and show as **Verified** on GitHub; a release whose tag is not Verified is not ours.
