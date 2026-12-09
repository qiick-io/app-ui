# Rendered UI parity

Products use the shared [Pest browser harness](../standards/browser-parity/) in their existing Chromium job. It compares rendered, seeded screens with one reviewed JSON spec per surface. Failures name each changed field by JSON Pointer and show the expected and rendered values.

| Surface         | States                                                                                                                                         |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| API keys        | Populated and empty list, create drawer (shared section titles, Set all to, field order), invalid expiry, show-once secret dialog, key details |
| First-run setup | Valid link and open form, closed setup, invalid token                                                                                          |
| Users           | Populated list, invitation form                                                                                                                |
| Roles           | Populated list                                                                                                                                 |
| Settings        | Secondary navigation, General, Localization                                                                                                    |

The contract includes screen and overlay titles, ordered fields, visible labels and required markers, control types, defaults, help and errors, footer layout, table columns and cells, sticky pinning, and rows no taller than 41 CSS pixels (with half a pixel of rounding tolerance). Fixed instants and a non-UTC account time zone make changes to date formatting or zone conversion visible in the diff. The DOM provides the rendered helper text and any exposed `data-i18n-key`. Passwords and full API keys are redacted during collection.

For API keys **create**, every product asserts the same shared section titles (Key details, Permissions, Expiry, Restrictions), the Set all to control, and the baseline field order from `ApiKeyForm`. Product-only slots (owner, Brain access, resource labels) stay as documented `uiParity.divergences` entries; forking the form markup is not an approved divergence.

## Rollout

Excubia runs every state. Instituta runs the API keys create state, so the shared create drawer is checked in both products; its other surfaces are pending in [instituta-core#577](https://github.com/qiick-io/instituta-core/issues/577). Product integration is pending for [Signaculum](https://github.com/qiick-io/signaculum-core/issues/396), and [Externa](https://github.com/qiick-io/externa-core/issues/942).

## Use in a product

Add `tests/BrowserParity/RenderedUiParityBrowserTest.php`. Load `BrowserParityService.php` from `QIICK_UI_PARITY_ROOT` and use `scenarios()` as the Pest dataset. Each scenario provisions the data it needs, calls Pest's `visit()` in the test closure, waits for the intended UI state and calls `assertRendered()` with the Playwright page. Use `main` for a page and the dialog or drawer root for an overlay. Use the same English locale, `America/New_York` account time zone and [fixture instant](../standards/browser-parity/BrowserParityService.php) as the reference. Freeze Laravel time before seeding and call `freezeBrowserClock()` on pages with time-dependent controls or statuses.

Add the `qiick-io/app-ui/.github/actions/browser-parity` action, pinned to a full app-ui commit SHA, after Chromium installation and the production asset build in the product's browser job. The action uses the product's existing Pest and Playwright dependencies and a fresh in-memory SQLite database. For a local equivalent, set `QIICK_UI_PARITY_ROOT` to a checkout's `standards/browser-parity` directory and run `vendor/bin/pest tests/BrowserParity/RenderedUiParityBrowserTest.php` with SQLite.

When a product has an approved difference, record its exact rendered effect under `uiParity.divergences` in `qiick-standards.json`. Each scenario entry requires a reason, a decision link, a review date and the precise expected and rendered values for each changed pointer. The gate rejects additional changes, expired entries and stale exceptions.

```json
{
    "uiParity": {
        "divergences": {
            "setup/open": {
                "reason": "Show the installed product name in the first-run title.",
                "decision": "https://github.com/qiick-io/app-ui/issues/426",
                "review_by": "2027-06-30",
                "changes": {
                    "/pageTitle": {
                        "expected": "Set up Externa",
                        "actual": "Set up Example"
                    }
                }
            }
        }
    }
}
```

## Add a surface

Choose the reference implementation and add a real product visit for every state. Capture those states with `QIICK_UI_PARITY_RECORD_DIR` set to an existing local directory. The harness writes one `surface--state.json` file per rendered state. Review the output against the pattern, then place state names and their captured objects in `standards/browser-parity/specs/<surface>.json`. Open an app-ui PR with the reference revision and update the coverage table. Product PRs then pin that revision and implement each new state. Keep route locators and fixtures in each product so the shared extractor always reads the UI the product ships.
