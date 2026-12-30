/**
 * F63: the bar over selected rows is the one in `@qiick/filter-bar`, and its
 * actions are data (label, icon, `isDestructive`), so every bar has the same
 * icons and button styles (docs/list-page.md, "Selection bar").
 *
 * TypeScript and registry drift enforce this for the registry's `FilterBar`. The
 * check reads source text for what they cannot see:
 *
 * 1. `bulkActions` that holds markup, for a product with its own copy of the bar.
 * 2. `bulkAiAction` that holds anything but one outlined AI control.
 * 3. A hand-built bar: a "3 selected" label with a control that clears the
 *    selection, or the shared label outside the shared bar. The dense file bar
 *    is the one exception.
 * 4. An override that lets a product keep its own version of the shared bar.
 *
 * shortcut: a text scan that follows no variables or spread props. A hand-built
 * bar whose translation keys do not end in `selectedCount` or `selectedRows` is
 * not seen, nor is an AI control that does something else. Upgrade to a lint
 * rule on the JSX tree if products start doing that.
 */

const SHARED_SELECTION_BAR = 'resources/js/components/admin/filter-bar.tsx';
/** Icon buttons that spill into a menu, documented in docs/list-page.md. */
const DENSE_FILE_BAR =
    'resources/js/components/admin/files/files-selection-toolbar.tsx';
const TEST_PATHS =
    /(?:^|\/)(?:__tests__|__fixtures__|node_modules)\/|\.(?:test|spec|stories)\./;

const BULK_ACTIONS_VALUE = /\bbulkActions\s*=\s*[{(]/g;
const BULK_AI_ACTION_VALUE = /\bbulkAiAction\s*=\s*[{(]/g;
const CLOSING_BRACKET = { '{': '}', '(': ')' };
/** Every JSX element has one of these, and TypeScript generics have none. */
const JSX_MARKUP = /<>|<\/|\/>/;
const OPENING_TAG = /<(?<name>[A-Za-z][\w.]*)(?=[\s/>])/g;
const AI_CONTROL = /<(?:\w*Ai(?=[A-Z])\w*|Sparkles)\b/;
const SHARED_LABEL = /\bt\(\s*(["'`])dataTable\.selectedRows\1/;
const SELECTED_COUNT_LABEL = /\bt\(\s*(["'`])[\w.]*\bselected(?:Count|Rows)\1/;
const CLEAR_SELECTION = /\bclearSelection["'`]|\bonClear(?:Selection)?\b/;

/**
 * Blank comments (keeping line breaks) so commented-out markup is not flagged.
 * Strings stay: a `//` inside one starts no comment.
 * @param {string} source
 * @returns {string}
 */
function blankComments(source) {
    return source.replace(
        /(["'`])(?:\\[^]|(?!\1)[^\\])*\1|\/\*[^]*?\*\/|^[\t ]*\/\/[^\n]*/gm,
        (match, quote) => (quote ? match : match.replace(/[^\n]/g, ' ')),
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
 * What is wrong with the value of `bulkAiAction`, or null.
 * @param {string} value
 * @returns {string | null}
 */
function aiActionProblem(value) {
    if (!JSX_MARKUP.test(value)) {
        return 'passes bulkAiAction from elsewhere, where it cannot be checked. Write the one AI control inline';
    }

    const tags = [...value.matchAll(OPENING_TAG)].map((match) => ({
        name: match.groups?.name ?? '',
        // Up to the next tag: enough to find the variant of a button.
        text: /^<[^<]*/.exec(value.slice(match.index))?.[0] ?? '',
    }));
    // One control may hold one icon, which has no children.
    const isOneControl =
        !/<>/.test(value) &&
        tags.length <= 2 &&
        // A first element that closes itself holds no icon: the second is another control.
        (tags.length < 2 || !tags[0].text.includes('/>')) &&
        tags.slice(1).every(({ text }) => text.includes('/>'));
    const hasOtherStyle =
        tags.some(
            ({ name, text }) =>
                /^button$/i.test(name) && !/\bvariant="outline"/.test(text),
        ) || /\bvariant=(?!"outline")/.test(value);

    return isOneControl && !hasOtherStyle && AI_CONTROL.test(value)
        ? null
        : 'puts more than one outlined AI control in bulkAiAction. Pass other actions in bulkActions';
}

/**
 * @param {string} relativePath - Path relative to the product root
 * @param {string} source
 * @returns {string[]} One message per finding, `path:line message`
 */
export function findSelectionBarViolations(relativePath, source) {
    if (
        !/\.[cm]?[jt]sx$/.test(relativePath) ||
        relativePath === SHARED_SELECTION_BAR ||
        relativePath === DENSE_FILE_BAR ||
        TEST_PATHS.test(relativePath)
    ) {
        return [];
    }

    const scanned = blankComments(source);
    const location = (index) =>
        `${relativePath}:${scanned.slice(0, index).split('\n').length}`;
    const valueOf = (match) =>
        bracketed(scanned, match.index + match[0].length - 1);
    const label =
        SHARED_LABEL.exec(scanned) ??
        (CLEAR_SELECTION.test(scanned)
            ? SELECTED_COUNT_LABEL.exec(scanned)
            : null);

    return [
        ...[...scanned.matchAll(BULK_ACTIONS_VALUE)]
            .filter((match) => JSX_MARKUP.test(valueOf(match)))
            .map(
                (match) =>
                    `${location(match.index)} builds bulk actions from markup. Pass FilterBar a list of actions with a label and an icon (@qiick/filter-bar).`,
            ),
        ...[...scanned.matchAll(BULK_AI_ACTION_VALUE)].flatMap((match) => {
            const problem = aiActionProblem(valueOf(match));

            return problem === null
                ? []
                : [`${location(match.index)} ${problem} (@qiick/filter-bar).`];
        }),
        ...(label === null
            ? []
            : [
                  `${location(label.index)} builds its own selection bar. Use FilterBar with selectedCount and bulkActions (@qiick/filter-bar).`,
              ]),
    ];
}

/**
 * An override switches off registry drift for the bar, so the bar itself could change.
 * @param {string | null} overrides - The text of `app-ui.overrides.json`
 * @returns {string[]}
 */
export function findSelectionBarOverrideViolations(overrides) {
    return overrides !== null && SHARED_SELECTION_BAR in JSON.parse(overrides)
        ? [
              `app-ui.overrides.json lets this repo change ${SHARED_SELECTION_BAR}. Take the registry copy and remove the entry.`,
          ]
        : [];
}
