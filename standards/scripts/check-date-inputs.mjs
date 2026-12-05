const NATIVE_DATE_TYPES = /^(?:date|datetime-local|time|month|week)$/i;
const INPUT_TYPE_ATTRIBUTE = /^(?:type|:{1,2}type|v-bind:type)$/i;
const TAG = /<(?<closing>\/)?(?<tag>[a-z_$][\w$:.-]*|(?=>))(?=[\s/>])/i;
const HTML_COMMENT = /<!--[^]*?-->|\{\{--[^]*?--\}\}/;
const BLADE_CODE =
    /<\?(?:php|=)[^]*?\?>|@php\b[^]*?@endphp|\{\{[^]*?\}\}|\{!![^]*?!!\}/i;
const JAVASCRIPT_STRING = /"(?:\\[^]|[^"\\\r\n])*"|'(?:\\[^]|[^'\\\r\n])*'/;
const JAVASCRIPT_COMMENT = /\/\*[^]*?\*\/|\/\/[^\n]*/;
const JAVASCRIPT_TOKENS = [
    JAVASCRIPT_COMMENT.source,
    JAVASCRIPT_STRING.source,
    '(?<template>`)',
    '(?<delimiter>[{}()])',
];
const TAG_PART =
    /\s*(?:(?<end>\/?>)|(?<expression>\{)|(?<attribute>[@\w:.-]+)(?<assignment>\s*=\s*)?)/y;
const HTML_ATTRIBUTE_VALUE = /"([^"]*)"|'([^']*)'|([^\s"'`=<>{}]+)/y;
const SIMPLE_CONDITIONAL = /^!?[\w$]+(?:\.[\w$]+)*\s*\?([^:]+):(.+)$/s;

/** Templates can contain nested backticks in interpolations. Ignore the whole template, including those expressions. */
function templateEnd(source, start) {
    const tokens = /\\[^]|\$\{|`/g;
    tokens.lastIndex = start + 1;

    for (let token = tokens.exec(source); token; token = tokens.exec(source)) {
        if (token[0] === '`') {
            return tokens.lastIndex;
        }

        if (token[0] === '${') {
            tokens.lastIndex = expressionEnd(source, tokens.lastIndex - 1, '}');
        }
    }

    return source.length;
}

/** Find the end of a bound expression or Blade directive, skipping delimiters inside literals. */
function expressionEnd(source, start, closingDelimiter) {
    const tokens = new RegExp(JAVASCRIPT_TOKENS.join('|'), 'g');
    tokens.lastIndex = start + 1;
    let depth = 1;

    for (let token = tokens.exec(source); token; token = tokens.exec(source)) {
        if (token.groups.template) {
            tokens.lastIndex = templateEnd(source, token.index);
        } else if (token.groups.delimiter === source[start]) {
            depth++;
        } else if (token.groups.delimiter === closingDelimiter) {
            depth--;

            if (depth === 0) {
                return tokens.lastIndex;
            }
        }
    }

    return source.length;
}

/** Read opening-tag attributes before scanning their child JSX expressions. */
function openingTag(source, start) {
    const attributes = [];
    const expressions = [];
    const parts = new RegExp(TAG_PART);
    const values = new RegExp(HTML_ATTRIBUTE_VALUE);
    parts.lastIndex = start;

    for (let part = parts.exec(source); part; part = parts.exec(source)) {
        const { end, expression, attribute, assignment } = part.groups;

        if (end) {
            return {
                attributes,
                expressions,
                end: parts.lastIndex,
                isSelfClosing: end === '/>',
            };
        }

        if (expression || (assignment && source[parts.lastIndex] === '{')) {
            const expressionStart = parts.lastIndex - (expression ? 1 : 0);
            parts.lastIndex = expressionEnd(source, expressionStart, '}');
            expressions.push([expressionStart + 1, parts.lastIndex - 1]);

            if (assignment) {
                attributes.push({
                    name: attribute,
                    value: source.slice(
                        expressionStart + 1,
                        parts.lastIndex - 1,
                    ),
                    isBound: true,
                });
            }
        } else if (assignment) {
            values.lastIndex = parts.lastIndex;
            const match = values.exec(source);

            if (!match) {
                return null;
            }

            const value = match[1] ?? match[2] ?? match[3];
            attributes.push({
                name: attribute,
                value,
                isBound: attribute.includes(':') || /\{\{|\{!!/.test(value),
            });
            parts.lastIndex = values.lastIndex;
        } else if (attribute.startsWith('@')) {
            const argumentsStart = /^\s*\(/.exec(source.slice(parts.lastIndex));

            if (argumentsStart) {
                parts.lastIndex = expressionEnd(
                    source,
                    parts.lastIndex + argumentsStart[0].length - 1,
                    ')',
                );
            }
        }
    }

    return null;
}

/** Walk markup and embedded script separately so quoted examples never become tags. */
function* inputTypes(
    source,
    { start = 0, end = source.length, mode = 'script' } = {},
) {
    const isScript = mode === 'script';
    const tokens = new RegExp(
        [
            HTML_COMMENT.source,
            ...(isScript
                ? JAVASCRIPT_TOKENS
                : mode === 'markup'
                  ? [BLADE_CODE.source, '(?<directive>@[a-z]\\w*\\s*\\()']
                  : ['(?<brace>\\{)']),
            TAG.source,
        ].join('|'),
        'gi',
    );
    tokens.lastIndex = start;
    const jsxTags = [];

    for (
        let token = tokens.exec(source);
        token && token.index < end;
        token = tokens.exec(source)
    ) {
        const { template, brace, directive, tag, closing } = token.groups;

        if (template) {
            tokens.lastIndex = templateEnd(source, token.index);
        } else if (directive) {
            tokens.lastIndex = expressionEnd(source, tokens.lastIndex - 1, ')');
        } else if (brace === '{' && mode === 'jsx') {
            tokens.lastIndex = expressionEnd(source, token.index, '}');
            yield* inputTypes(source, {
                start: token.index + 1,
                end: tokens.lastIndex - 1,
            });
        } else if (closing && mode === 'jsx') {
            if (jsxTags.at(-1) === tag) {
                jsxTags.pop();
            }

            if (jsxTags.length === 0) {
                return source.indexOf('>', tokens.lastIndex) + 1;
            }
        } else if (tag !== undefined && !closing) {
            const opening = openingTag(source, tokens.lastIndex);

            if (!opening) {
                continue;
            }

            tokens.lastIndex = opening.end;

            if (
                !opening.isSelfClosing &&
                isScript &&
                source.includes(`</${tag}`, opening.end)
            ) {
                // JSX elements have a closing tag. TypeScript type arguments do not.
                tokens.lastIndex = yield* inputTypes(source, {
                    start: token.index,
                    end,
                    mode: 'jsx',
                });
                continue;
            }

            if (mode === 'markup' && tag.toLowerCase() === 'script') {
                const closingScript = /<\/script\s*>/gi;
                closingScript.lastIndex = opening.end;
                const scriptEnd = closingScript.exec(source);

                if (scriptEnd) {
                    yield* inputTypes(source, {
                        start: opening.end,
                        end: scriptEnd.index,
                    });
                    tokens.lastIndex = closingScript.lastIndex;
                }
            }

            if (/input$/i.test(tag)) {
                for (const attribute of opening.attributes.filter(({ name }) =>
                    INPUT_TYPE_ATTRIBUTE.test(name),
                )) {
                    yield { tag, index: token.index, ...attribute };
                }
            }

            if (mode !== 'markup') {
                for (const [
                    expressionStart,
                    expressionEnd,
                ] of opening.expressions) {
                    yield* inputTypes(source, {
                        start: expressionStart,
                        end: expressionEnd,
                    });
                }
            }

            if (!opening.isSelfClosing && mode === 'jsx') {
                jsxTags.push(tag);
            }
        }
    }

    return end;
}

/** Only unwrap literal syntax. Resolving variables or evaluating product code would make the check unsound. */
function literalInputType(expression) {
    let value = expression.trim();

    while (
        (value.startsWith('(') && value.endsWith(')')) ||
        /\s+as\s+const$/.test(value)
    ) {
        value =
            value.startsWith('(') && value.endsWith(')')
                ? value.slice(1, -1).trim()
                : value.replace(/\s+as\s+const$/, '').trim();
    }

    if (value === 'null') {
        return '';
    }

    return /^(?:"([^"\\]*)"|'([^'\\]*)'|`([^`\\$]*)`)$/
        .exec(value)
        ?.slice(1)
        .find((literal) => literal !== undefined);
}

/** Prove both branches of a simple type toggle without resolving its condition. */
function boundInputTypes(expression) {
    const literal = literalInputType(expression);

    if (literal !== undefined) {
        return [literal];
    }

    const conditional = SIMPLE_CONDITIONAL.exec(expression.trim());

    if (conditional) {
        const whenTrue = literalInputType(conditional[1]);
        const whenFalse = literalInputType(conditional[2]);

        if (whenTrue !== undefined && whenFalse !== undefined) {
            return [whenTrue, whenFalse];
        }
    }

    return undefined;
}

/** Registry drift verifies the native input primitive. F48 checks its consumers. */
function isRegistryInputForwarding(relativePath, tag, value) {
    return (
        tag === 'input' &&
        value.trim() === 'type' &&
        /^resources\/js\/components\/ui\/input\.[jt]sx?$/.test(relativePath)
    );
}

/** F48 flags native date types and bound types whose safety the source cannot prove. */
export function findDateInputViolations(relativePath, source) {
    const mode = /\.(?:blade\.php|vue|svelte)$/i.test(relativePath)
        ? 'markup'
        : 'script';
    const replacement = 'Use @qiick/date-picker or @qiick/date-range-picker.';

    return Array.from(inputTypes(source, { mode })).flatMap(
        ({ tag, index, value, isBound }) => {
            const types = isBound ? boundInputTypes(value) : [value];
            const nativeType = types
                ?.map((type) => type.trim().toLowerCase())
                .find((type) => NATIVE_DATE_TYPES.test(type));

            if (types && !nativeType) {
                return [];
            }

            if (!types && isRegistryInputForwarding(relativePath, tag, value)) {
                return [];
            }

            const location = `${relativePath}:${source.slice(0, index).split('\n').length}`;

            return nativeType
                ? [
                      `${location} uses native type="${nativeType}". ${replacement}`,
                  ]
                : [
                      `${location} cannot prove that the bound input type excludes native date and time controls. Use a static non-date type or a shared picker.`,
                  ];
        },
    );
}
