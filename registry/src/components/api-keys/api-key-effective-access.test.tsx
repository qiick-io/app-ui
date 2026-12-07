import { act, cleanup, render, screen, within } from '@testing-library/react';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiKeyEffectiveAccessPreview } from '@/components/api-keys/api-key-effective-access';
import en from '../../../locales/en.json';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

it('announces the server result and discards stale permissions when selections change', async () => {
    const readSummary = {
        can: 'This key can read reports.',
        cannot: 'It cannot resolve exceptions.',
    };
    const writeSummary = {
        can: 'This key can resolve exceptions.',
        cannot: 'It cannot change settings.',
    };
    const delayedRead = Promise.withResolvers<Response>();
    const delayedWrite = Promise.withResolvers<Response>();
    const fetchPreview = vi.fn<typeof fetch>();
    fetchPreview
        .mockResolvedValueOnce(Response.json(readSummary))
        .mockReturnValueOnce(delayedRead.promise)
        .mockReturnValueOnce(delayedWrite.promise);
    vi.stubGlobal('fetch', fetchPreview);
    const i18n = createInstance();
    await i18n.init({ lng: 'en', resources: { en: { translation: en } } });

    const preview = (url: string) => (
        <I18nextProvider i18n={i18n}>
            <ApiKeyEffectiveAccessPreview url={url} />
        </I18nextProvider>
    );
    const view = render(preview('/preview?scopes[]=reports:read'));
    const status = screen.getByRole('status');
    expect(await within(status).findByText(readSummary.can)).toBeTruthy();
    expect(within(status).getByText(readSummary.cannot)).toBeTruthy();

    view.rerender(preview('/preview?scopes[]=projects:read'));
    expect(within(status).queryByText(readSummary.can)).toBeNull();
    view.rerender(preview('/preview?scopes[]=exceptions:write'));
    expect(fetchPreview.mock.calls[1][1]?.signal?.aborted).toBe(true);

    delayedWrite.resolve(Response.json(writeSummary));
    expect(await within(status).findByText(writeSummary.can)).toBeTruthy();
    await act(async () => delayedRead.resolve(Response.json(readSummary)));
    expect(within(status).queryByText(readSummary.can)).toBeNull();
    expect(within(status).getByText(writeSummary.cannot)).toBeTruthy();
});
