# 0010 Security and release defaults

## Status

Accepted

## Date

2026-12-10

## Context

Gap reviews asked for fleet defaults on access-token format, password policy, MCP dynamic client metadata, webhook signatures, vulnerability exchange documents, CRA classification and identity baselines before release candidates.

## Decision

Signaculum and `laravel-mcp-oauth` access tokens adopt RFC 9068 (`typ: at+jwt` with `iss`, `aud`, public `sub`, `client_id` and `scope`); resource servers check `typ`, `iss` and `aud`. Passwords follow NIST SP 800-63B-4: minimum fifteen characters by default, no composition rules, a local blocklist on by default, and the HIBP k-anonymity check opt-in. Client ID Metadata Documents are on by default in `laravel-mcp-oauth` 1.0. Externa webhooks move to Standard Webhooks in two minors (dual headers, then drop the legacy signature header). OpenVEX is the default VEX format; CSAF is produced only on a downstream request.

**CRA classification (F57).** The publisher of qiick releases is a natural person and nothing is monetized in the EU, so current distribution is non-commercial free and open-source software outside the CRA product-on-the-market scope. Vulnerability handling still applies. The repository maintainer is the contingent Art. 14 reporting owner if a product enters manufacturer scope; Art. 24 steward duties apply only if a legal person later provides that support. Each public repo records this in `GOVERNANCE.md` **Regulatory role** as fleet policy.

**Identity baselines (F58–F61).** The fleet follows RFC 9700 (including multi-issuer mix-up defence and the independent sender-constrained access-token recommendation), RFC 8725 (mutually exclusive JWT-kind validation without mandating distinct keys for every OIDC profile), the MCP authorization specification revision 2026-07-28 (server and client duties, including authorization-response issuer validation), and OpenID Connect RP-Initiated Logout 1.0 plus Back-Channel Logout 1.0 (with confirmation and recoverable-only back-channel retries).

**OpenTelemetry (F62).** Telemetry is off by default. Off-server telemetry requires operator opt-in and privacy disclosure (F29). When telemetry is collected or emitted, use OpenTelemetry semantic conventions, including scrubbed `url.full` on HTTP client spans and F10 privacy on telemetry attributes, log bodies and exception details.

## Alternatives considered

- Opaque access tokens without an audience profile: rejected for the provider and MCP OAuth packages before RC.
- Composition rules for passwords: rejected; NIST prefers length and blocklists over complexity theatre.
- CIMD off by default: rejected; remote MCP connectors expect discovery metadata.
- Leaving CRA classification only in private notes: rejected; public `GOVERNANCE.md` is fleet policy for the current non-commercial outcome and contingent Art. 14 ownership.

## Consequences

Product and package release candidates inherit these defaults. F57 is a staged conventions check (warn until adopted or 2027-03-01). F58–F62 are documentation and review rules until package checklists carry red-first coverage. Step-up lifetime is five minutes per [0009](0009-step-up-confirmation-standard.md).

## Links

- Related: [0009 Step-up confirmation](0009-step-up-confirmation-standard.md)
- Externa webhooks: [externa-core 0004](https://github.com/qiick-io/externa-core/blob/develop/docs/adr/0004-outbound-webhooks-standard-webhooks.md)
- Fleet rules: [F57–F62 in operations](https://github.com/qiick-io/app-ui/blob/develop/standards/rules/compliance.md#f57-cra-classification-and-art-14-reporting)
