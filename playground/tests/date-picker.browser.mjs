import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import process from 'node:process';
import { after, before, test } from 'node:test';

const { chromium } = createRequire(import.meta.url)('playwright');
const playgroundUrl = process.env.PLAYGROUND_URL ?? 'http://127.0.0.1:45475';
const viewportMargin = 16;
const pickers = [
    {
        route: 'date-picker',
        triggerName: 'Choose date for Activity from',
        dialogName: 'Choose date for Activity from',
        months: 1,
    },
    {
        route: 'date-range-picker',
        triggerName: 'Any date, Created between',
        dialogName: 'Created between',
        months: 2,
    },
];
const viewports = [
    { width: 1200, height: 700, anchorTop: 620, theme: '' },
    { width: 390, height: 340, anchorTop: 140, theme: '/dark' },
];
let browser;

before(async () => {
    browser = await chromium.launch();
});

after(async () => {
    await browser?.close();
});

/** Read the real dialog after Radix and the entrance animation have settled. */
function dialogLayout(dialog) {
    return dialog.evaluate(async (panel) => {
        const nextFrame = () =>
            new Promise((resolve) => requestAnimationFrame(() => resolve()));
        await nextFrame();
        await nextFrame();
        await Promise.all(
            panel.getAnimations().map((animation) => animation.finished),
        );
        const { left, right, top, bottom, height } =
            panel.getBoundingClientRect();

        return { left, right, top, bottom, height, side: panel.dataset.side };
    });
}

function assertViewportBounds(layout, { width, height }) {
    const bounds = JSON.stringify(layout);
    assert.ok(layout.left >= viewportMargin - 0.5, bounds);
    assert.ok(layout.right <= width - viewportMargin + 0.5, bounds);
    assert.ok(layout.top >= viewportMargin - 0.5, bounds);
    assert.ok(layout.bottom <= height - viewportMargin + 0.5, bounds);
}

for (const picker of pickers) {
    for (const { width, height, anchorTop, theme } of viewports) {
        test(`${picker.route} fits both viewport edges and stays put through month navigation at ${width} × ${height}`, async () => {
            const viewport = { width, height };
            const page = await browser.newPage({ viewport, locale: 'en-US' });

            try {
                await page.clock.setFixedTime(new Date('2027-03-15T12:00Z'));
                await page.goto(`${playgroundUrl}/#/date-picker${theme}`);
                const trigger = page.getByRole('button', {
                    name: picker.triggerName,
                    exact: true,
                });
                const dialog = page.getByRole('dialog', {
                    name: picker.dialogName,
                    exact: true,
                });
                const nextMonth = dialog.getByRole('button', {
                    name: /next month/i,
                });
                const captions = dialog.locator('.rdp-month_caption');

                await trigger.evaluate((button, top) => {
                    Object.assign(button.style, {
                        position: 'fixed',
                        top: `${top}px`,
                        left: '12px',
                        width: '105px',
                    });
                }, anchorTop);
                await trigger.press('Enter');
                const openingLayout = await dialogLayout(dialog);
                const openingCaptions = await captions.allTextContents();

                await nextMonth.press('Enter');
                assert.notDeepEqual(
                    await captions.allTextContents(),
                    openingCaptions,
                );
                const leftLayout = await dialogLayout(dialog);
                const leftCaptions = await captions.allTextContents();

                // Move the still-open trigger with the viewport unchanged, as in DATE-CLIP.
                await trigger.evaluate((button) => {
                    button.style.left = 'auto';
                    button.style.right = '1px';
                });
                await nextMonth.press('Enter');
                assert.notDeepEqual(
                    await captions.allTextContents(),
                    leftCaptions,
                );
                const rightLayout = await dialogLayout(dialog);
                assertViewportBounds(rightLayout, viewport);
                assertViewportBounds(leftLayout, viewport);
                assertViewportBounds(openingLayout, viewport);
                assert.equal(leftLayout.side, openingLayout.side);
                assert.equal(leftLayout.height, openingLayout.height);
                assert.equal(rightLayout.side, openingLayout.side);
                assert.equal(rightLayout.height, openingLayout.height);
                assert.ok(
                    rightLayout.left > leftLayout.left,
                    'dialog follows the trigger',
                );
                assert.deepEqual(
                    await dialog
                        .locator('tbody')
                        .evaluateAll((months) =>
                            months.map((month) => month.rows.length),
                        ),
                    Array(picker.months).fill(6),
                );

                await page.keyboard.press('Escape');
                await dialog.waitFor({ state: 'hidden' });
                await trigger.evaluate((button) => {
                    button.style.top = '12px';
                });
                await trigger.press('Enter');
                const reopenedLayout = await dialogLayout(dialog);
                assertViewportBounds(reopenedLayout, viewport);
                assert.equal(reopenedLayout.side, 'bottom');
            } finally {
                await page.close();
            }
        });
    }
}
