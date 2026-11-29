# Accessibility statement

<!-- Fleet convention F40. Replace the placeholders, link this page from the README and the UI's help or footer, and review it at every minor release. -->

<Product> aims to be usable by everyone. This statement covers <Product> <version>, as shipped by the maintainer; an operator who changes the UI or adds content is responsible for those changes.

## Conformance status

<Product> is designed to conform to [WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA, which covers the web requirements of [EN 301 549](https://www.etsi.org/standards/get-standards?search=EN+301+549) V3.2.1 (chapter 9, WCAG 2.1 AA) used by the European Accessibility Act (Directive (EU) 2019/882). Status: <!-- fully conformant | partially conformant (see Known limitations) | no user interface -->.

Light, dark and high-contrast themes are tested; every function is reachable by keyboard with a visible focus.

## Known limitations

| Where      | What does not conform | Criterion | Issue | Planned fix |
| ---------- | --------------------- | --------- | ----- | ----------- |
| None known |                       |           |       |             |

## How it was tested

- Automated on every pull request: the shared `ui-quality` checks (theme tokens, contrast in every theme, axe on the main screens, WCAG 2.2 target size and focus).
- Browser tests of keyboard, focus and dialog flows in light and dark (`tests/Browser`).
- Manual review on <date> with <screen reader and browser>, recorded in <link>.

## Feedback

Report an accessibility barrier as a GitHub issue on this repository with the `accessibility` label, or privately through the contact in `SECURITY.md` if it involves personal data. We answer within 5 working days and give a date for the fix.

Last reviewed: <YYYY-MM-DD>.
