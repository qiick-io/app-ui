import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installPrivateInertiaHistoryGuard } from '../standards/templates/product/resources/js/lib/private-inertia-history.ts';

test('private history rotates its key before a stale entry or cached page can restore', (testContext) => {
    const calls = [];
    const root = { hidden: false };
    globalThis.document = { documentElement: root };
    globalThis.window = Object.assign(new EventTarget(), {
        performance: { getEntriesByType: () => [{ type: 'back_forward' }] },
        location: {
            reload() {
                assert.equal(root.hidden, true);
                calls.push('reload');
            },
        },
    });
    testContext.after(() => {
        delete globalThis.window;
        delete globalThis.document;
    });

    installPrivateInertiaHistoryGuard(() => calls.push('rotate'));
    assert.deepEqual(calls, ['rotate']);

    window.addEventListener('popstate', () => calls.push('restore'));
    window.dispatchEvent(
        Object.assign(new Event('popstate'), { state: { page: {} } }),
    );
    assert.deepEqual(calls.splice(0), ['rotate', 'restore']);

    window.dispatchEvent(
        Object.assign(new Event('popstate'), {
            state: { page: new ArrayBuffer(16) },
        }),
    );
    assert.deepEqual(calls.splice(0), ['rotate', 'reload']);

    root.hidden = false;
    window.dispatchEvent(
        Object.assign(new Event('pagehide'), { persisted: true }),
    );
    assert.equal(root.hidden, true);
    assert.deepEqual(calls, []);
    window.dispatchEvent(
        Object.assign(new Event('pageshow'), { persisted: true }),
    );
    assert.deepEqual(calls, ['rotate', 'reload']);
});
