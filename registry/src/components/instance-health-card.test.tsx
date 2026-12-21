import { cleanup, render, screen } from '@testing-library/react';
import i18n from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { InstanceHealthCard } from '@/components/instance-health-card';
import type { InstanceHealthSnapshot } from '@/components/instance-health-card';
import en from '../../locales/en.json';

const HEALTHY: InstanceHealthSnapshot = {
    status: 'ok',
    queue: { status: 'ok', pending: 0, failed: 0 },
    scheduler: {
        status: 'ok',
        lastRunAt: new Date(Date.now() - 60_000).toISOString(),
        isLate: false,
        isReadable: true,
    },
    database: { status: 'ok', isReachable: true },
    cache: { status: 'ok', isReachable: true },
    disk: { status: 'ok', freeBytes: 20 * 1024 ** 3, usedPercent: 40 },
    version: '1.4.0',
    buildId: 'a1b2c3d',
    excubiaUrl: 'https://excubia.example.test',
};

beforeAll(async () => {
    if (!i18n.isInitialized) {
        await i18n.use(initReactI18next).init({
            lng: 'en',
            resources: { en: { translation: en } },
        });
    }
});

afterEach(() => {
    cleanup();
});

describe('InstanceHealthCard', () => {
    it('shows current checks, version and the Excubia link', () => {
        render(
            <I18nextProvider i18n={i18n}>
                <InstanceHealthCard health={HEALTHY} />
            </I18nextProvider>,
        );

        expect(screen.getByText('Instance health')).toBeTruthy();
        expect(screen.getByText('0 pending, 0 failed')).toBeTruthy();
        expect(screen.getByText('1.4.0 · a1b2c3d')).toBeTruthy();
        expect(
            screen.getByRole('link', { name: /Details in Excubia/ }),
        ).toBeTruthy();
        expect(screen.queryByText(/redis:\/\//)).toBeNull();
        expect(screen.queryByText(/Exception/)).toBeNull();

        const healthList = document.querySelector('dl');

        expect(healthList).toBeTruthy();

        for (const healthGroup of healthList?.children ?? []) {
            expect(healthGroup.tagName).toBe('DIV');

            for (const healthItem of healthGroup.children) {
                expect(['DT', 'DD']).toContain(healthItem.tagName);
            }
        }
    });

    it('keeps the dashboard up when a check cannot be computed', () => {
        render(
            <I18nextProvider i18n={i18n}>
                <InstanceHealthCard health={null} />
            </I18nextProvider>,
        );

        expect(
            screen.getByText(
                'Health could not be read. The rest of the dashboard is unchanged.',
            ),
        ).toBeTruthy();
        expect(screen.getByText('Failing')).toBeTruthy();
    });

    it('shows an unavailable row instead of a hostname when a check failed', () => {
        render(
            <I18nextProvider i18n={i18n}>
                <InstanceHealthCard
                    health={{
                        ...HEALTHY,
                        status: 'failing',
                        database: { status: 'failing', isReachable: null },
                        cache: { status: 'failing', isReachable: false },
                        excubiaUrl: null,
                    }}
                />
            </I18nextProvider>,
        );

        expect(screen.getByText('Unavailable')).toBeTruthy();
        expect(screen.getByText('Unreachable')).toBeTruthy();
        expect(
            screen.queryByRole('link', { name: /Details in Excubia/ }),
        ).toBeNull();
    });

    it('says never ran only when the scheduler check itself succeeded', () => {
        render(
            <I18nextProvider i18n={i18n}>
                <InstanceHealthCard
                    health={{
                        ...HEALTHY,
                        status: 'failing',
                        scheduler: {
                            status: 'failing',
                            lastRunAt: null,
                            isLate: true,
                            isReadable: true,
                        },
                    }}
                />
            </I18nextProvider>,
        );

        expect(screen.getByText('Never ran')).toBeTruthy();
        expect(screen.queryByText('Unavailable')).toBeNull();
    });

    it('shows unavailable when the scheduler check could not be read', () => {
        render(
            <I18nextProvider i18n={i18n}>
                <InstanceHealthCard
                    health={{
                        ...HEALTHY,
                        status: 'failing',
                        scheduler: {
                            status: 'failing',
                            lastRunAt: null,
                            isLate: true,
                            isReadable: false,
                        },
                    }}
                />
            </I18nextProvider>,
        );

        expect(screen.getByText('Unavailable')).toBeTruthy();
        expect(screen.queryByText('Never ran')).toBeNull();
    });

    it('shows a capped failed-jobs count as a lower bound', () => {
        render(
            <I18nextProvider i18n={i18n}>
                <InstanceHealthCard
                    health={{
                        ...HEALTHY,
                        status: 'warning',
                        queue: {
                            status: 'warning',
                            pending: 18,
                            failed: 999,
                            isFailedCapped: true,
                        },
                    }}
                />
            </I18nextProvider>,
        );

        expect(screen.getByText('18 pending, 999+ failed')).toBeTruthy();
        expect(screen.queryByText('18 pending, 999 failed')).toBeNull();
    });

    it('keeps a long build id readable', () => {
        const longBuildId = 'a'.repeat(64);

        render(
            <I18nextProvider i18n={i18n}>
                <InstanceHealthCard
                    health={{
                        ...HEALTHY,
                        buildId: longBuildId,
                    }}
                />
            </I18nextProvider>,
        );

        const versionDetail = screen.getByText(`1.4.0 · ${longBuildId}`);

        expect(versionDetail).toBeTruthy();
        expect(versionDetail.getAttribute('title')).toBe(
            `1.4.0 · ${longBuildId}`,
        );
        expect(versionDetail.className).toContain('wrap-anywhere');
    });
});
