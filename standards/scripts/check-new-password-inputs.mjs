/**
 * F52: every field where a user chooses a new password (setup, registration,
 * reset, own change, admin create and edit, invitation) uses
 * `@qiick/password-input` with `isNewPassword`, so it shows the length-only
 * strength meter and the qiick/laravel-access guidance the same way in every
 * product (docs/auth.md#new-password-fields). Registry drift proves the
 * component itself; this check finds the call sites that bypass it.
 *
 * A new-password field is recognised by its markup:
 *
 * - `autoComplete="new-password"` on a `PasswordInput`, or on any element
 *   whose literal `name` or `id` contains "password" (WCAG 1.3.5 requires the
 *   token on these fields anyway). Secrets such as `oidc_client_secret` also
 *   carry the token to stop autofill; their names do not say "password", so
 *   they are not flagged.
 * - A raw `<input>` or `<Input>` new-password field is always a finding.
 * - Any other component (`PasswordInput`, or a product's field wrapper that
 *   forwards to it, such as a setup page's `SetupField`) needs
 *   `isNewPassword`, except a confirmation field (`name` or `id` containing
 *   "confirm"), which takes no meter.
 *
 * shortcut: a regular-expression scan, not a JSX parser; a field whose
 * attributes all come from a spread (`<PasswordInput {...inputProps} />`) is
 * not seen, and a wrapper is trusted to forward `isNewPassword`. Upgrade to an ESLint rule on the JSX tree if products hide new
 * password fields that way.
 */

/** Registry copies are verified by registry drift, the component by its own item. */
const EXEMPT_PATHS =
    /^resources\/js\/components\/(?:ui\/|ai-elements\/|password-input\.[jt]sx?$)/;
const TEST_PATHS =
    /(?:^|\/)(?:__tests__|__fixtures__|node_modules)\/|\.(?:test|spec|stories)\./;
const OPENING_TAG =
    /<(?<name>[A-Za-z][\w.]*)(?=[\s/>])(?<attributes>(?:"[^"]*"|'[^']*'|\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}|[^"'{}<>])*)>/g;
const NEW_PASSWORD_AUTOCOMPLETE =
    /\bautoComplete\s*=\s*(?:"new-password"|'new-password'|\{\s*(["'`])new-password\1\s*\})/i;
const IS_NEW_PASSWORD =
    /(?:^|\s)isNewPassword(?=[\s=/>]|$)(?!\s*=\s*\{\s*false\s*\})/;

/**
 * The literal value of `name` or `id`, or '' when the attribute is absent or computed.
 * @param {string} attributes
 * @param {'name' | 'id'} attributeName
 * @returns {string}
 */
function literalAttribute(attributes, attributeName) {
    const match = attributes.match(
        new RegExp(
            `(?:^|\\s)${attributeName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|\\{\\s*["'\`]([^"'\`]*)["'\`]\\s*\\})`,
        ),
    );

    return match ? (match[1] ?? match[2] ?? match[3] ?? '') : '';
}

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
export function findNewPasswordInputViolations(relativePath, source) {
    if (
        !/\.[cm]?[jt]sx$/.test(relativePath) ||
        EXEMPT_PATHS.test(relativePath) ||
        TEST_PATHS.test(relativePath)
    ) {
        return [];
    }

    const scanned = blankComments(source);
    const location = (index) =>
        `${relativePath}:${scanned.slice(0, index).split('\n').length}`;
    const remedy =
        'Use PasswordInput from @qiick/password-input with isNewPassword (docs/auth.md#new-password-fields).';

    return [...scanned.matchAll(OPENING_TAG)].flatMap(({ groups, index }) => {
        const isPasswordInput = groups.name === 'PasswordInput';
        const isNewPassword = IS_NEW_PASSWORD.test(groups.attributes);
        const fieldName = `${literalAttribute(groups.attributes, 'name')} ${literalAttribute(groups.attributes, 'id')}`;
        const isNewPasswordField =
            isNewPassword ||
            (NEW_PASSWORD_AUTOCOMPLETE.test(groups.attributes) &&
                (isPasswordInput || /password/i.test(fieldName)));

        if (!isNewPasswordField) {
            return [];
        }

        if (groups.name === 'input' || groups.name === 'Input') {
            return [
                `${location(index)} renders a new-password field as <${groups.name}>. ${remedy}`,
            ];
        }

        if (!isNewPassword && !/confirm/i.test(fieldName)) {
            return [
                `${location(index)} renders a new-password <${groups.name}> without isNewPassword, so it has no strength meter or guidance. ${remedy}`,
            ];
        }

        return [];
    });
}
