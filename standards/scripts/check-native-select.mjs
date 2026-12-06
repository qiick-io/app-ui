/**
 * F50: products cannot ship a native <select> or NativeSelect outside the
 * documented exceptions (docs/forms.md). Registry drift covers the primitive;
 * this check covers product consumers.
 */

const SELECT_TAG =
    /<(?<name>select|NativeSelect|NativeSelectOption|NativeSelectOptGroup)\b/g;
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

    const withoutLiterals = source.replace(
        /(["'`])(?:\\[^]|(?!\1)[^\\])*\1|\/\*[^]*?\*\/|<!--[^]*?-->|\{\{--[^]*?--\}\}|^[\t ]*\/\/[^\n]*/gm,
        (match, quote) => (quote ? match : match.replace(/[^\n]/g, ' ')),
    );
    const location = (index) =>
        `${relativePath}:${withoutLiterals.slice(0, index).split('\n').length}`;
    const replacement =
        'Use @qiick/select for short lists, @qiick/combobox for searchable lists, or @qiick/paginated-multi-select for multi-choice.';

    const importHits = [...withoutLiterals.matchAll(NATIVE_SELECT_IMPORT)].map(
        (match) =>
            `${location(match.index)} imports NativeSelect. ${replacement}`,
    );
    const tagHits = [...withoutLiterals.matchAll(SELECT_TAG)].map((match) => {
        const tagName = match.groups?.name ?? 'select';

        return `${location(match.index)} renders <${tagName}>. ${replacement}`;
    });

    return [...importHits, ...tagHits];
}
