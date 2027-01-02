import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installNonInertiaErrorToast } from '../standards/templates/product/resources/js/lib/non-inertia-error.ts';

function dispatch(handler, headers) {
    const event = {
        detail: { response: { headers } },
        isPrevented: false,
        preventDefault() {
            this.isPrevented = true;
        },
    };
    handler(event);

    return event.isPrevented;
}

test('a non-Inertia error response shows the toast instead of the modal', () => {
    let handler;
    let shown = 0;
    installNonInertiaErrorToast(
        {
            on(type, callback) {
                assert.equal(type, 'httpException');
                handler = callback;
            },
        },
        () => shown++,
    );

    assert.equal(dispatch(handler, { 'content-type': 'text/plain' }), true);
    assert.equal(shown, 1);

    // Inertia renders its own error page, whatever the header case.
    assert.equal(dispatch(handler, { 'X-Inertia': 'true' }), false);
    assert.equal(shown, 1);
});
