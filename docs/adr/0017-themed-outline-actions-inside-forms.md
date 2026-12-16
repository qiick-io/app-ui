# 0017 Themed outline actions inside forms

## Status

Accepted

## Date

2026-12-15

## Context

Enabled section actions inside a form can look disabled when they use neutral outlines. Field-specific actions also need enough room for their icons and labels.

## Decision

Use the shared `primary-outline` Button for secondary actions inside forms. Use the theme primary colour for the border and text, provide visible hover and keyboard focus states, and add a leading icon. Field-specific action rows span the field width, give each button equal space, and stack at full width on narrow layouts.

## Alternatives rejected

- Recolour every outline button. Neutral controls appear in many other contexts, so a global change would widen the rollout.
- Fill the buttons with primary colour. Filled buttons signal the main action in the form.

## Consequences

Products can adopt the shared variant at their section actions and remove local copies of the variant once their registry includes it.

## Links

- [Implementation PR](https://github.com/qiick-io/app-ui/pull/472)
- [UI standard](../../standards/rules/ui.md)
- [Forms pattern](../forms.md#section-actions)
- [First product use](https://github.com/qiick-io/instituta-core/pull/682)
