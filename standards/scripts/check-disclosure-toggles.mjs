/**
 * F51: a section the user opens on demand uses `@qiick/collapsible-section`
 * (or `Accordion`), never a plain button (docs/disclosure.md). A plain button
 * that reveals a section gives no sign that it opens anything: no chevron, and
 * often no `aria-expanded` either.
 *
 * The check reads source text, so it looks for the two shapes products wrote:
 *
 * 1. A `<CollapsibleTrigger>` (bare or `asChild`) with no chevron icon.
 * 2. A `<button>` / `<Button>` that flips an open / show / expand state in its
 *    `onClick` and carries neither `aria-expanded` nor `aria-pressed` (a
 *    pressed toggle, like "show password", is not a disclosure).
 *
 * shortcut: a regular-expression scan, not a JSX parser; a toggle written
 * through a named handler (`onClick={toggle}`) is not seen. Upgrade to an
 * ESLint rule on the JSX tree if products start hiding toggles that way.
 */

/** Registry primitives and AI Elements are verified by registry drift instead. */
const REGISTRY_COPY_PATHS = /^resources\/js\/components\/(?:ui|ai-elements)\//;
const TEST_PATHS =
    /(?:^|\/)(?:__tests__|__fixtures__|node_modules)\/|\.(?:test|spec|stories)\./;

const COLLAPSIBLE_TRIGGER =
    /<CollapsibleTrigger\b[^>]*>(?<trigger>[^]*?)<\/CollapsibleTrigger>/g;
const CHEVRON_ICON = /<Chevron[A-Za-z]*\b/;
const BUTTON_OPENING_TAG =
    /<(?<name>button|Button)\b(?<attributes>(?:"[^"]*"|'[^']*'|\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}|[^"'{}<>])*)>/g;
/** `setShowAdvanced(!showAdvanced)` or `setIsOpen((current) => !current)`. */
const DISCLOSURE_STATE_TOGGLE =
    /\bonClick=\{[^]*?\bset(?![A-Za-z]*(?:Password|Secret|Token))(?:Is|Are)?(?:Open|Opened|Show|Showing|Shown|Expand|Expanded|Collapsed|Advanced|More|Details|Reveal|Revealed|Visible)[A-Za-z]*\(\s*(?:\(?\s*[A-Za-z]+\s*\)?\s*=>\s*)?!/;
const TOGGLE_STATE_ATTRIBUTE = /\baria-(?:expanded|pressed)\b/;

/**
 * Blank comments (keeping line breaks) so commented-out markup is not flagged.
 * @param {string} source
 * @returns {string}
 */
function blankComments(source) {
    return source.replace(/\/\*[^]*?\*\/|(?<!:)\/\/[^\n]*/g, (match) =>
        match.replace(/[^\n]/g, ' '),
    );
}

/**
 * @param {string} relativePath - Path relative to the product root
 * @param {string} source
 * @returns {string[]} One message per finding, `path:line message`
 */
export function findDisclosureToggleViolations(relativePath, source) {
    if (
        !/\.[cm]?[jt]sx$/.test(relativePath) ||
        REGISTRY_COPY_PATHS.test(relativePath) ||
        TEST_PATHS.test(relativePath)
    ) {
        return [];
    }

    const scanned = blankComments(source);
    const location = (index) =>
        `${relativePath}:${scanned.slice(0, index).split('\n').length}`;
    const replacement =
        'Reveal a section with @qiick/collapsible-section (or Accordion), never a plain button.';

    const triggersWithoutChevron = [...scanned.matchAll(COLLAPSIBLE_TRIGGER)]
        .filter((match) => !CHEVRON_ICON.test(match.groups?.trigger ?? ''))
        .map(
            (match) =>
                `${location(match.index)} renders a CollapsibleTrigger without a chevron. ${replacement}`,
        );
    const plainToggleButtons = [...scanned.matchAll(BUTTON_OPENING_TAG)]
        .filter(({ groups }) => {
            const attributes = groups?.attributes ?? '';

            return (
                DISCLOSURE_STATE_TOGGLE.test(attributes) &&
                !TOGGLE_STATE_ATTRIBUTE.test(attributes)
            );
        })
        .map(
            (match) =>
                `${location(match.index)} toggles a section from a button without aria-expanded. ${replacement}`,
        );

    return [...triggersWithoutChevron, ...plainToggleButtons];
}
