# 0010 Security and release defaults

## Status

Accepted

## Date

2026-12-10

## Context

Gap reviews asked for fleet defaults on access-token format, password policy, MCP dynamic client metadata, webhook signatures and vulnerability exchange documents before release candidates.

## Decision

Signaculum and `laravel-mcp-oauth` access tokens adopt RFC 9068 (`typ: at+jwt` with `iss`, `aud`, public `sub`, `client_id` and `scope`); resource servers check `typ`, `iss` and `aud`. Passwords follow NIST SP 800-63B-4: minimum fifteen characters by default, no composition rules, a local blocklist on by default, and the HIBP k-anonymity check opt-in. Client ID Metadata Documents are on by default in `laravel-mcp-oauth` 1.0. Externa webhooks move to Standard Webhooks in two minors (dual headers, then drop the legacy signature header). OpenVEX is the default VEX format; CSAF is produced only on a downstream request. Publisher classification under the EU Cyber Resilience Act is revisited when the distribution model changes.

## Alternatives considered

- Opaque access tokens without an audience profile: rejected for the provider and MCP OAuth packages before RC.
- Composition rules for passwords: rejected; NIST prefers length and blocklists over complexity theatre.
- CIMD off by default: rejected; remote MCP connectors expect discovery metadata.

## Consequences

Product and package release candidates inherit these defaults. Externa's webhook dual-header window is documented in its own ADR. Step-up lifetime is five minutes per [0009](0009-step-up-confirmation-standard.md).

## Links

- Related: [0009 Step-up confirmation](0009-step-up-confirmation-standard.md)
- Externa webhooks: [externa-core 0004](https://github.com/qiick-io/externa-core/blob/develop/docs/adr/0004-outbound-webhooks-standard-webhooks.md)
