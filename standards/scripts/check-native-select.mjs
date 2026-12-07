/**
 * F50: products cannot ship a native <select> or NativeSelect outside the
 * documented exceptions (docs/forms.md). Registry drift covers the primitive;
 * this check covers product consumers.
 */

/** Exact tag names only — `\b` after `select` falsely matches `<select-widget`. */
const SELECT_TAG =
    /<(?<name>select|NativeSelect|NativeSelectOption|NativeSelectOptGroup)(?=[\s/>])/g;
const NATIVE_SELECT_IMPORT =
    /(?:\bfrom\s*|\b(?:import|require)\(\s*)(["'])(?:[^"'\n]*\/)?(?:ui\/)?native-select(?:\.[cm]?[jt]sx?)?\1/g;

/**
 * Paths relative to the product root that may still use NativeSelect.
 * Keep in sync with the exceptions named in docs/forms.md.
 */
export const NATIVE_SELECT_ALLOWED_PATHS = [
    /^resources\/js\/components\/ui\/native-select\.[jt]sx?$/,
    /^resources\/js\/components\/grouped-view-tabs\.[jt]sx?$/,
];

/**
 * @param {string} relativePath
 * @returns {boolean}
 */
export function isNativeSelectAllowed(relativePath) {
    return NATIVE_SELECT_ALLOWED_PATHS.some((pattern) =>
        pattern.test(relativePath),
    );
}

/**
 * Blank block comments, HTML/Blade comments, and every `//` line comment
 * (including trailing ones). Skip `://` so URLs stay intact.
 *
 * Follow-up: `//` inside a quoted string (for example `"see // NativeSelect"`)
 * is still blanked before string ranges are computed, so document that miss
 * rather than inventing a full JS tokenizer here.
 * @param {string} source
 * @returns {string}
 */
function blankComments(source) {
    return source.replace(
        /\/\*[^]*?\*\/|<!--[^]*?-->|\{\{--[^]*?--\}\}|(?<!:)\/\/[^\n]*/g,
        (match) => match.replace(/[^\n]/g, ' '),
    );
}

/**
 * Ranges of JS/TS string and template literals. Single quotes require a
 * non-identifier before the opener so JSX text like `Don't` is not treated
 * as a string (which would wipe real tags between two apostrophes).
 * @param {string} source
 * @returns {Array<{ start: number, end: number }>}
 */
function stringLiteralRanges(source) {
    const ranges = [];
    const pattern =
        /"(?:\\[^]|[^"\\\r\n])*"|`(?:\\[^]|(?!`|\$\{)[^\\]|\$\{[^]*?\})*`|(?<![A-Za-z0-9_$])'(?:\\[^]|[^'\\\r\n])*'/g;

    for (const match of source.matchAll(pattern)) {
        ranges.push({
            start: match.index,
            end: match.index + match[0].length,
        });
    }

    return ranges;
}

/**
 * @param {number} index
 * @param {Array<{ start: number, end: number }>} ranges
 * @returns {boolean}
 */
function isInsideRange(index, ranges) {
    return ranges.some((range) => index >= range.start && index < range.end);
}

/**
 * Blank string and template literals for tag scanning.
 * @param {string} source
 * @returns {string}
 */
function blankStringLiterals(source) {
    const chars = [...source];

    for (const range of stringLiteralRanges(source)) {
        for (let index = range.start; index < range.end; index++) {
            if (chars[index] !== '\n') {
                chars[index] = ' ';
            }
        }
    }

    return chars.join('');
}

/**
 * @param {string} relativePath
 * @param {string} source
 * @returns {string[]}
 */
export function findNativeSelectViolations(relativePath, source) {
    if (isNativeSelectAllowed(relativePath)) {
        return [];
    }

    if (
        /(?:^|\/)(?:__tests__|__fixtures__|node_modules)\/|\.(?:test|spec|stories)\./.test(
            relativePath,
        )
    ) {
        return [];
    }

    const withoutComments = blankComments(source);
    const stringRanges = stringLiteralRanges(withoutComments);
    const withoutLiterals = blankStringLiterals(withoutComments);
    const location = (index, scanned) =>
        `${relativePath}:${scanned.slice(0, index).split('\n').length}`;
    const replacement =
        'Use @qiick/select for short lists, @qiick/combobox for searchable lists, or @qiick/paginated-multi-select for multi-choice.';

    // Real imports keep their path string; skip matches that sit inside a
    // documenting string such as `"import … from '…/native-select'"`.
    const importHits = [...withoutComments.matchAll(NATIVE_SELECT_IMPORT)]
        .filter((match) => !isInsideRange(match.index, stringRanges))
        .map(
            (match) =>
                `${location(match.index, withoutComments)} imports NativeSelect. ${replacement}`,
        );
    const tagHits = [...withoutLiterals.matchAll(SELECT_TAG)].map((match) => {
        const tagName = match.groups?.name ?? 'select';

        return `${location(match.index, withoutLiterals)} renders <${tagName}>. ${replacement}`;
    });

    return [...importHits, ...tagHits];
}
