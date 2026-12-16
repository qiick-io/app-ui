# 0016 Modal required actions as footer buttons

## Status

Accepted

## Date

2026-12-16

## Context

The shared step-up dialog’s blocked state (no eligible confirmation method) showed a red field error and a plain body text link to manage passkeys and 2FA. That link did not read as the required next step, and Cancel was the only footer control. The fleet modal footer pattern already puts the one required action as the primary button next to Cancel.

## Decision

In a modal or alert dialog, an action the user must take to continue is a primary footer button in the theme colour, never a text link alone in the body. Explanatory copy stays in the body. When the block is a missing prerequisite rather than a failed submission, use a warning or neutral tone instead of an error. The step-up dialog implements this with `recoveryHref` / `recoveryLabel` and a warning Alert for the blocked state.

## Alternatives rejected

- Keep a body text link and style it more like a link: still fails the modal footer pattern and is easy to miss next to Cancel.
- Use a destructive/error Alert for the blocked prerequisite: overstates a recoverable enrollment gap as a failure.

## Consequences

Products that pass a recovery slot as ReactNode must switch to `recoveryHref` (and optional `recoveryLabel`) when they re-pull `@qiick/step-up-dialog`. UI rule 17 in `standards/rules/ui.md` records the general modal rule.

## Links

- Implementation: [App UI #469](https://github.com/qiick-io/app-ui/pull/469)

- UI rule: [standards/rules/ui.md](../../standards/rules/ui.md)
- Pattern: [docs/optional/step-up-confirmation.md](../optional/step-up-confirmation.md)
- Blocked state: [docs/sensitive-actions.md](../sensitive-actions.md#blocked-and-recovery-states)
