# App UI registry and playground

- This repo owns the UI rules and the registry. List every deliberate change from the reference app in [the registry README](../../registry/README.md). Copy the reference app files named on the pattern page.
- A new shared solution becomes an [optional pattern](../optional/README.md) with registry items, a playground route, an entry in [the pattern catalogue](../../standards/patterns.json), and a page from the template.
- Use the [pattern pages](../README.md) and [theme guide](../theme.md). Before adding, re-pulling, or changing an upstream shadcn or AI Elements item, read its current upstream page. Record its page, style, and date in the registry README and describe what changed upstream in the PR.
- Run `npm run build` and commit `public/r` with its registry sources. CI fails when the generated registry is stale.
