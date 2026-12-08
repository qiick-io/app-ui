import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { JSDOM } from 'jsdom';

test('describes real field and table semantics without leaking the fixture secret', () => {
    const dom = new JSDOM(
        `<main>
            <h1>API keys</h1>
            <label for="expiry">Expires <span>*</span></label>
            <input id="expiry" value="08/13/2026 08:00" required aria-describedby="hint">
            <p id="hint" data-i18n-key="expiry.hint">America/New_York</p>
            <select aria-label="Legacy picker"><option>Read</option></select>
            <select data-clipped aria-hidden="true"><option>Proxy</option></select>
            <input data-test="api-key-secret-value" readonly value="fixture-not-for-output">
            <table><thead><tr><th style="position:sticky;left:0">Name</th></tr></thead>
            <tbody><tr data-height="53"><td>Parity integration</td></tr></tbody></table>
            <footer><button data-left="30">Create</button><button data-left="0">Cancel</button></footer>
        </main>`,
        { runScripts: 'outside-only' },
    );
    const { window } = dom;

    try {
        // JSDOM supplies the DOM but lacks a layout engine. Hand it the browser measurements.
        Object.defineProperty(window.HTMLElement.prototype, 'innerText', {
            get() {
                return this.textContent;
            },
        });
        window.HTMLElement.prototype.checkVisibility = () => true;
        window.HTMLElement.prototype.getBoundingClientRect = function () {
            const height = Number(this.dataset.height ?? 24);

            return {
                height,
                width: this.hasAttribute('data-clipped') ? 1 : 100,
                top: 0,
                bottom: height,
                left: Number(this.dataset.left ?? 0),
            };
        };
        const extractor = readFileSync(
            new URL(
                '../standards/browser-parity/describe-surface.js',
                import.meta.url,
            ),
            'utf8',
        );
        const describe = window.eval(extractor);
        const rendered = JSON.parse(
            JSON.stringify(
                describe({ rootSelector: 'main', maximumRowHeight: 41.5 }),
            ),
        );

        assert.deepEqual(
            rendered.fields.map(({ kind }) => kind),
            ['text', 'native-select', 'text'],
        );
        assert.deepEqual(rendered.fields[0], {
            label: 'Expires',
            kind: 'text',
            hasRequiredMarker: true,
            isRequired: true,
            isReadOnly: false,
            value: '08/13/2026 08:00',
            placeholder: null,
            descriptions: [{ key: 'expiry.hint', text: 'America/New_York' }],
        });
        assert.equal(rendered.fields[2].value, '<secret>');
        assert.equal(rendered.tables[0].columns[0].pinned, 'left');
        assert.deepEqual(rendered.tables[0].oversizedRows, [
            { row: 1, height: 53 },
        ]);
        assert.deepEqual(
            rendered.footerActions.map(({ label }) => label),
            ['Cancel', 'Create'],
        );
        assert.throws(
            () => describe({ rootSelector: 'dialog' }),
            /Missing visible parity root/,
        );
    } finally {
        window.close();
    }
});
