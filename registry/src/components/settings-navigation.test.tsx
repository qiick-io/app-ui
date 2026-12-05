import { cleanup, render, screen, within } from '@testing-library/react';
import { createInstance } from 'i18next';
import { Bug, User } from 'lucide-react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, expect, it, vi } from 'vitest';
import { SettingsNavigation } from '@/components/settings-navigation';
import { SidebarProvider } from '@/components/ui/sidebar';
import navigation from '../../../playground/src/screens/settings-navigation.json';

vi.hoisted(() => {
    Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        value: () => ({
            matches: false,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
        }),
    });
});

afterEach(cleanup);

it('localizes authorized links and keeps the report link at the end of the nav', async () => {
    const i18n = createInstance();
    await i18n.init({
        lng: 'it',
        resources: {
            it: {
                translation: {
                    settingsNavigation: {
                        title: 'Impostazioni',
                        groups: { account: 'Account' },
                        items: {
                            profile: 'Profilo',
                            'report-a-bug': 'Segnala un problema',
                        },
                    },
                },
            },
        },
    });

    render(
        <I18nextProvider i18n={i18n}>
            <SidebarProvider>
                <SettingsNavigation
                    navigation={navigation}
                    links={{
                        profile: {
                            href: '/settings/profile',
                            icon: User,
                            isActive: true,
                        },
                        'report-a-bug': { href: '/support', icon: Bug },
                    }}
                />
            </SidebarProvider>
        </I18nextProvider>,
    );

    const menu = within(
        screen.getByRole('navigation', { name: 'Impostazioni' }),
    );
    expect(menu.getAllByRole('link').map((link) => link.textContent)).toEqual([
        'Profilo',
        'Segnala un problema',
    ]);
    expect(
        menu
            .getByRole('link', { name: 'Profilo' })
            .getAttribute('aria-current'),
    ).toBe('page');
    expect(menu.queryByText('Instance')).toBeNull();
    expect(
        menu.getByRole<HTMLAnchorElement>('link', {
            name: 'Segnala un problema',
        }).target,
    ).toBe('_blank');
});
