### Changed

- **Standards pages by task.** The security, data and operations page is split into five: [data and operations](standards/rules/operations.md), [security](standards/rules/security.md), [supply chain](standards/rules/supply-chain.md), [compliance](standards/rules/compliance.md) and [identity](standards/rules/identity.md). No rule changed. Links to a rule on the old page still work: a table there says which page holds it.
- **Cursor.** `.cursor/rules/code-craftsmanship.mdc`, which Cursor adds to every request, now holds the code page only. The other topics load through `AGENTS.md` when a task needs them.

### Upgrade notes

- Run the standards sync after raising the pin. It adds four pages under `docs/agents/`.
