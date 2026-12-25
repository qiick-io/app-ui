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

it('keeps the previous result while a new selection loads and discards stale answers', async () => {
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

    const preview = (url: string | null) => (
        <I18nextProvider i18n={i18n}>
            <ApiKeyEffectiveAccessPreview url={url} />
        </I18nextProvider>
    );
    const view = render(preview('/preview?scopes[]=reports:read'));
    const status = screen.getByRole('status');
    expect(await within(status).findByText(readSummary.can)).toBeTruthy();
    expect(within(status).getByText(readSummary.cannot)).toBeTruthy();

    view.rerender(preview('/preview?scopes[]=projects:read'));
    expect(within(status).getByText(readSummary.can)).toBeTruthy();
    expect(status.getAttribute('aria-busy')).toBe('true');
    await vi.waitFor(() => expect(fetchPreview).toHaveBeenCalledTimes(2));
    view.rerender(preview('/preview?scopes[]=exceptions:write'));
    expect(fetchPreview.mock.calls[1][1]?.signal?.aborted).toBe(true);

    expect(within(status).getByText(readSummary.can)).toBeTruthy();
    await vi.waitFor(() => expect(fetchPreview).toHaveBeenCalledTimes(3));

    delayedWrite.resolve(Response.json(writeSummary));
    expect(await within(status).findByText(writeSummary.can)).toBeTruthy();
    await act(async () => delayedRead.resolve(Response.json(readSummary)));
    expect(within(status).queryByText(readSummary.can)).toBeNull();
    expect(within(status).getByText(writeSummary.cannot)).toBeTruthy();
    expect(status.getAttribute('aria-busy')).toBe('false');

    view.rerender(preview(null));
    expect(screen.getByRole('status')).toBe(status);
    expect(within(status).getByText('No access')).toBeTruthy();
    expect(within(status).queryByText(writeSummary.can)).toBeNull();
    expect(status.getAttribute('aria-busy')).toBe('false');
});
