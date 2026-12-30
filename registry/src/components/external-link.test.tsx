import { cleanup, render, screen } from '@testing-library/react';
import i18n from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
    ExternalLink,
    withOpensInNewTabNotice,
} from '@/components/external-link';

beforeAll(async () => {
    if (!i18n.isInitialized) {
        await i18n.use(initReactI18next).init({
            lng: 'en',
            resources: {
                en: {
                    translation: {
                        a11y: { opensInNewTab: 'opens in a new tab' },
                    },
                },
                it: {
                    translation: {
                        a11y: { opensInNewTab: 'si apre in una nuova scheda' },
                    },
                },
            },
        });
    }
});

afterEach(async () => {
    cleanup();
    await i18n.changeLanguage('en');
});

describe('ExternalLink', () => {
    it('discloses the new tab for string and React-node labels', () => {
        const docsLabel = 'Docs';
        const { rerender } = render(
            <I18nextProvider i18n={i18n}>
                <ExternalLink href="https://example.com">
                    {docsLabel}
                </ExternalLink>
            </I18nextProvider>,
        );

        expect(
            screen
                .getByRole('link', { name: /docs.*opens in a new tab/i })
                .getAttribute('rel'),
        ).toBe('noopener noreferrer');

        rerender(
            <I18nextProvider i18n={i18n}>
                <ExternalLink href="https://example.com">
                    <span>{docsLabel}</span>
                </ExternalLink>
            </I18nextProvider>,
        );

        expect(
            screen.getByRole('link', { name: /docs.*opens in a new tab/i }),
        ).toBeTruthy();
    });

    it('keeps a caller aria-label and still appends the notice', () => {
        const buildId = '3f9c2ab';
        const buildLabel = 'Build 3f9c2ab: open the commit';

        render(
            <I18nextProvider i18n={i18n}>
                <ExternalLink
                    href="https://example.com"
                    aria-label={buildLabel}
                >
                    {buildId}
                </ExternalLink>
            </I18nextProvider>,
        );

        expect(
            screen.getByRole('link', {
                name: /build 3f9c2ab: open the commit \(opens in a new tab\)/i,
            }),
        ).toBeTruthy();
    });

    it('localizes the notice', async () => {
        await i18n.changeLanguage('it');
        const docsLabel = 'Docs';

        render(
            <I18nextProvider i18n={i18n}>
                <ExternalLink href="https://example.com">
                    {docsLabel}
                </ExternalLink>
            </I18nextProvider>,
        );

        expect(
            screen.getByRole('link', {
                name: /docs.*si apre in una nuova scheda/i,
            }),
        ).toBeTruthy();
    });

    it('does not duplicate an existing notice in the label', () => {
        expect(
            withOpensInNewTabNotice(
                'Docs (opens in a new tab)',
                'opens in a new tab',
            ),
        ).toBe('Docs (opens in a new tab)');
    });

    it('extends aria-labelledby with the localized new-tab notice', () => {
        const docsLabel = 'Docs';

        render(
            <I18nextProvider i18n={i18n}>
                <span id="docs-title">{docsLabel}</span>
                <ExternalLink
                    href="https://example.com"
                    aria-labelledby="docs-title"
                >
                    {docsLabel}
                </ExternalLink>
            </I18nextProvider>,
        );

        expect(
            screen.getByRole('link', {
                name: /docs.*opens in a new tab/i,
            }),
        ).toBeTruthy();
    });
});
