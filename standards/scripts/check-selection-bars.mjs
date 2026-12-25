/**
 * F63: the bar over selected rows is the one in `@qiick/filter-bar`, and its
 * actions are data (label, icon, `isDestructive`), so every bar has the same
 * icons and button styles (docs/list-page.md, "Selection bar").
 *
 * TypeScript and registry drift enforce this for the registry's `FilterBar`. The
 * check reads source text for what they cannot see:
 *
 * 1. `bulkActions` that holds markup, for a product with its own copy of the bar.
 * 2. The shared "3 selected" label outside the shared bar: a hand-built one.
 *
 * shortcut: a text scan that follows no variables, so markup built elsewhere and
 * passed by another name is not seen. Upgrade to a lint rule on the JSX tree if
 * products start doing that.
 */

const SHARED_SELECTION_BAR =
    /^resources\/js\/components\/admin\/filter-bar\.[jt]sx$/;
const TEST_PATHS =
    /(?:^|\/)(?:__tests__|__fixtures__|node_modules)\/|\.(?:test|spec|stories)\./;

const BULK_ACTIONS_VALUE = /\bbulkActions\s*=\s*(?<open>[{(])/g;
const CLOSING_BRACKET = { '{': '}', '(': ')' };
/** Every JSX element has one of these, and TypeScript generics have none. */
const JSX_MARKUP = /<>|<\/|\/>/;
const SELECTED_ROWS_LABEL = /\bt\(\s*(["'])dataTable\.selectedRows\1/g;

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
 * The text from an opening bracket to its match.
 * @param {string} source
 * @param {number} start
 * @returns {string}
 */
function bracketed(source, start) {
    const open = source[start];
    const close = CLOSING_BRACKET[open];
    let depth = 0;

    for (let index = start; index < source.length; index += 1) {
        if (source[index] === open) {
            depth += 1;
        } else if (source[index] === close && (depth -= 1) === 0) {
            return source.slice(start, index);
        }
    }

    return source.slice(start);
}

/**
 * @param {string} relativePath - Path relative to the product root
 * @param {string} source
 * @returns {string[]} One message per finding, `path:line message`
 */
export function findSelectionBarViolations(relativePath, source) {
    if (
        !/\.[cm]?[jt]sx$/.test(relativePath) ||
        SHARED_SELECTION_BAR.test(relativePath) ||
        TEST_PATHS.test(relativePath)
    ) {
        return [];
    }

    const scanned = blankComments(source);
    const location = (index) =>
        `${relativePath}:${scanned.slice(0, index).split('\n').length}`;

    return [
        ...[...scanned.matchAll(BULK_ACTIONS_VALUE)]
            .filter((match) =>
                JSX_MARKUP.test(
                    bracketed(scanned, match.index + match[0].length - 1),
                ),
            )
            .map(
                (match) =>
                    `${location(match.index)} builds bulk actions from markup. Pass FilterBar a list of actions with a label and an icon (@qiick/filter-bar).`,
            ),
        ...[...scanned.matchAll(SELECTED_ROWS_LABEL)].map(
            (match) =>
                `${location(match.index)} builds its own selection bar. Use FilterBar with selectedCount and bulkActions (@qiick/filter-bar).`,
        ),
    ];
}
