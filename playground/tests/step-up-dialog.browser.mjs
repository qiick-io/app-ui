import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import process from 'node:process';
import { after, before, test } from 'node:test';

const { chromium } = createRequire(import.meta.url)('playwright');
const playgroundUrl = process.env.PLAYGROUND_URL ?? 'http://127.0.0.1:45475';
let browser;

before(async () => {
    browser = await chromium.launch();
});

after(async () => {
    await browser?.close();
});

test('arrow keys keep focus in the step-up radio group', async () => {
    const page = await browser.newPage();
    await page.goto(`${playgroundUrl}/#/step-up-dialog`);
    await page
        .getByRole('button', { name: 'Passkey, authenticator and password' })
        .click();
    const dialog = page.getByRole('alertdialog');
    await dialog.waitFor();
    await dialog.getByRole('radio').first().waitFor();
    await page.keyboard.press('Tab');
    const passkey = dialog.getByRole('radio', {
        name: /Confirm with the passkey on this device/,
    });
    assert.equal(
        await passkey.evaluate((radio) => radio === document.activeElement),
        true,
    );
    await page.keyboard.press('ArrowDown');
    const totp = dialog.getByRole('radio', {
        name: /Enter a code from your authenticator app/,
    });
    await totp.waitFor();
    await totp.waitFor({ state: 'visible' });
    await page.waitForFunction(
        (radio) => radio.getAttribute('aria-checked') === 'true',
        await totp.elementHandle(),
    );
    assert.equal(await totp.getAttribute('aria-checked'), 'true');
    assert.equal(
        await totp.evaluate((radio) => radio === document.activeElement),
        true,
    );
    await page.keyboard.press('ArrowDown');
    const password = dialog.getByRole('radio', {
        name: /Enter the password for this account/,
    });
    await page.waitForFunction(
        (radio) => radio.getAttribute('aria-checked') === 'true',
        await password.elementHandle(),
    );
    assert.equal(await password.getAttribute('aria-checked'), 'true');
    assert.equal(
        await password.evaluate((radio) => radio === document.activeElement),
        true,
    );
    await page.close();
});

test('a sole passkey names the method without a picker', async () => {
    const page = await browser.newPage();
    await page.goto(`${playgroundUrl}/#/step-up-dialog`);
    await page.getByRole('button', { name: 'Passkey only' }).click();
    const dialog = page.getByRole('alertdialog');
    await dialog.waitFor();
    await dialog.getByText('Passkey', { exact: true }).waitFor();
    assert.equal(await dialog.getByRole('radio').count(), 0);
    await page.close();
});
