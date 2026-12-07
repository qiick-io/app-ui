/** Read the same rendered contract in every product after its scenario is ready. */
(
    () =>
    ({ rootSelector, navigationSelector, maximumRowHeight }) => {
        const normalize = (value) =>
            value
                .replace(/\b[a-z]{3}_(live|test)_[a-z\d]{40}\b/gi, '<secret>')
                .replace(/\b[a-z]{3}_(live|test)_([a-z\d]{8})\b/gi, 'key_$1_$2')
                .replace(/\s+/gu, ' ')
                .trim();
        const isVisible = (element) => {
            const bounds = element.getBoundingClientRect();

            // Radix also renders form controls clipped to 1px for submission.
            return (
                bounds.width > 1 &&
                bounds.height > 1 &&
                element.checkVisibility({ visibilityProperty: true })
            );
        };
        const visible = (container, selector) =>
            Array.from(container.querySelectorAll(selector)).filter(isVisible);
        const text = (element) => normalize(element?.innerText ?? '');
        const references = (element, attribute) =>
            (element.getAttribute(attribute) ?? '')
                .split(/\s+/)
                .map((identifier) => document.getElementById(identifier))
                .filter(Boolean);
        const name = (element) =>
            normalize(element.getAttribute('aria-label') ?? '') ||
            references(element, 'aria-labelledby').map(text).join(' ') ||
            text(element);
        const copy = (element) => ({
            text: text(element),
            key: element.getAttribute('data-i18n-key'),
        });
        const labelsByControl = new Map(
            Array.from(document.querySelectorAll('label[for]'), (label) => [
                label.htmlFor,
                label,
            ]),
        );
        const field = (control) => {
            const label =
                control.labels?.[0] ?? labelsByControl.get(control.id) ?? null;
            const labelText = text(label) || name(control);
            const role = control.getAttribute('role');
            const tag = control.localName;
            let kind = role ?? (tag === 'input' ? control.type : tag);

            if (tag === 'select') {
                kind = 'native-select';
            } else if (role === 'combobox' && tag === 'button') {
                kind = 'select';
            } else if (
                tag === 'button' &&
                control.getAttribute('aria-haspopup') === 'dialog'
            ) {
                kind = 'picker';
            }

            const container = control.closest('[data-slot="field"]');
            const descriptions = references(control, 'aria-describedby').filter(
                (element) =>
                    !element.matches(
                        '[role="alert"], [data-slot="field-error"]',
                    ),
            );

            if (container) {
                descriptions.push(
                    ...visible(container, '[data-slot="field-description"]'),
                );
            }

            const isSecret = control.matches(
                '[type="password"], [autocomplete="new-password"], [autocomplete="current-password"], [data-test="api-key-secret-value"], [data-testid="api-key-secret-value"]',
            );
            let value =
                tag === 'button'
                    ? text(control)
                    : normalize(control.value ?? '');

            if (kind === 'checkbox' || kind === 'switch' || kind === 'radio') {
                value =
                    control.checked ??
                    control.getAttribute('aria-checked') === 'true';
            } else if (isSecret && value) {
                value = '<secret>';
            }

            return {
                label: labelText.replace(/\s*\*$/u, ''),
                kind,
                hasRequiredMarker: labelText.endsWith('*'),
                isRequired:
                    !!control.required ||
                    control.getAttribute('aria-required') === 'true',
                isReadOnly: !!control.readOnly,
                value,
                placeholder: control.getAttribute('placeholder'),
                descriptions: Array.from(new Set(descriptions), copy),
            };
        };
        const action = (control) => ({
            label: name(control),
            type: control.getAttribute('type') ?? control.localName,
            isDisabled:
                !!control.disabled ||
                control.getAttribute('aria-disabled') === 'true',
        });
        const visualOrder = (first, second) => {
            const firstBounds = first.getBoundingClientRect();
            const secondBounds = second.getBoundingClientRect();

            return firstBounds.bottom > secondBounds.top &&
                secondBounds.bottom > firstBounds.top
                ? firstBounds.left - secondBounds.left
                : firstBounds.top - secondBounds.top;
        };
        const pinnedSide = (cell) => {
            const style = getComputedStyle(cell);

            if (style.position !== 'sticky') {
                return null;
            }

            if (style.left !== 'auto') {
                return 'left';
            }

            return style.right !== 'auto' ? 'right' : null;
        };
        const tableContract = (table) => {
            const rows = visible(
                table,
                'tbody > tr, [role="rowgroup"] > [role="row"]:has([role="cell"])',
            );
            const cells = (row) =>
                visible(row, 'th, td, [role="rowheader"], [role="cell"]');

            return {
                columns: visible(table, 'thead th, [role="columnheader"]').map(
                    (column) => ({
                        label: name(column),
                        pinned: pinnedSide(column),
                    }),
                ),
                rows: rows.map((row) =>
                    cells(row).map((cell) => ({
                        text: text(cell),
                        pinned: pinnedSide(cell),
                    })),
                ),
                oversizedRows: rows.flatMap((row, index) => {
                    const height = row.getBoundingClientRect().height;

                    return height > maximumRowHeight
                        ? [{ row: index + 1, height: Math.round(height) }]
                        : [];
                }),
            };
        };
        const root = document.querySelector(rootSelector);

        if (!root || !isVisible(root)) {
            throw new Error(`Missing visible parity root: ${rootSelector}`);
        }

        const controls =
            'input:not([type="hidden"]), textarea, select, [role="combobox"], [role="checkbox"], [role="radio"], [role="switch"], button[aria-haspopup="dialog"][id]';
        const footers =
            '[data-slot="form-footer-actions"], [data-slot="drawer-footer"], [data-slot="dialog-footer"], [data-slot="alert-dialog-footer"], footer';
        const navigation = navigationSelector
            ? document.querySelector(navigationSelector)
            : null;
        const groups = navigation
            ? visible(navigation, '[data-sidebar="group"]')
            : [];
        const overlay = root.matches('[role="dialog"], [role="alertdialog"]')
            ? root
            : null;

        if (navigationSelector && (!navigation || !isVisible(navigation))) {
            throw new Error(
                `Missing visible parity navigation: ${navigationSelector}`,
            );
        }

        return {
            pageTitle: overlay
                ? null
                : normalize(document.title.replace(/ - [^-]+$/u, '')),
            titles: visible(
                root,
                'h1, h2, h3, [role="heading"], [data-slot="empty-title"], [data-slot="drawer-title"], [data-slot="dialog-title"], [data-slot="alert-dialog-title"], [data-slot="sheet-title"]',
            ).map(text),
            overlay: overlay && {
                kind: overlay.getAttribute('data-slot') ?? overlay.localName,
                title: name(overlay),
            },
            fields: visible(root, controls)
                .filter(
                    (control) =>
                        !control.matches('[aria-hidden="true"]') ||
                        control.localName === 'select',
                )
                .map(field),
            helperText: visible(
                root,
                '[data-slot="field-description"], [data-slot="field-legend"], [data-slot$="-description"]',
            ).map(copy),
            paragraphs: visible(root, 'p').map(text).filter(Boolean),
            footerActions: visible(root, 'button, a[href]')
                .filter(
                    (control) =>
                        control.closest(footers) ||
                        control.matches('button[type="submit"]'),
                )
                .sort(visualOrder)
                .map(action),
            tables: visible(
                root,
                'table, [role="table"], [role="grid"]:has([role="columnheader"])',
            ).map(tableContract),
            details: visible(root, 'dl').map((description) =>
                visible(description, 'dt, dd').map(text),
            ),
            emptyStates: visible(root, '[data-slot="empty"]').map(text),
            errors: visible(
                root,
                '[role="alert"], [data-slot="field-error"], [data-variant="destructive"][data-slot="alert"]',
            )
                .map(text)
                .filter(Boolean),
            statusMessages: visible(root, '[role="status"]')
                .map(text)
                .filter(Boolean),
            navigation:
                navigation &&
                (groups.length ? groups : [navigation]).map((group) => ({
                    label: text(
                        group.querySelector('[data-sidebar="group-label"]'),
                    ),
                    links: visible(group, 'a[href]').map((link) => ({
                        label: name(link),
                        isCurrent: link.getAttribute('aria-current') === 'page',
                        isExternal: link.target === '_blank',
                    })),
                })),
        };
    }
)();
