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
 * Blank comments so documentation examples are not treated as markup.
 * @param {string} source
 * @returns {string}
 */
function blankComments(source) {
    return source.replace(
        /\/\*[^]*?\*\/|<!--[^]*?-->|\{\{--[^]*?--\}\}|^[\t ]*\/\/[^\n]*/gm,
        (match) => match.replace(/[^\n]/g, ' '),
    );
}

/**
 * Blank string and template literals so example markup in JS/TS strings
 * (and JSX attribute values that are pure string literals) is ignored.
 * @param {string} source
 * @returns {string}
 */
function blankStringLiterals(source) {
    return source.replace(/(["'`])(?:\\[^]|(?!\1)[^\\])*\1/g, (match) =>
        match.replace(/[^\n]/g, ' '),
    );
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

    // Imports live inside string literals — strip comments only for them.
    const withoutComments = blankComments(source);
    // Tags must not match examples in strings or comments.
    const withoutLiterals = blankStringLiterals(withoutComments);
    const location = (index, scanned) =>
        `${relativePath}:${scanned.slice(0, index).split('\n').length}`;
    const replacement =
        'Use @qiick/select for short lists, @qiick/combobox for searchable lists, or @qiick/paginated-multi-select for multi-choice.';

    const importHits = [...withoutComments.matchAll(NATIVE_SELECT_IMPORT)].map(
        (match) =>
            `${location(match.index, withoutComments)} imports NativeSelect. ${replacement}`,
    );
    const tagHits = [...withoutLiterals.matchAll(SELECT_TAG)].map((match) => {
        const tagName = match.groups?.name ?? 'select';

        return `${location(match.index, withoutLiterals)} renders <${tagName}>. ${replacement}`;
    });

    return [...importHits, ...tagHits];
}
