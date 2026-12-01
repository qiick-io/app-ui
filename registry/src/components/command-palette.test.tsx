import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { CommandPalette } from '@/components/command-palette';
import { ShortcutsProvider } from '@/components/keyboard-shortcuts';
import { navigationCommandPaletteItems } from '@/lib/command-palette-search';
import itLocale from '../../locales/it.json';

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: 'it',
        resources: { it: { translation: itLocale } },
        interpolation: { escapeValue: false },
    });
});

function stubResizeObserver() {
    // cmdk sizes its list using an observer that jsdom does not implement.
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe(): void {}
            unobserve(): void {}
            disconnect(): void {}
        },
    );
}

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

it('keeps a localized accessible search name while typing', () => {
    stubResizeObserver();
    render(
        <ShortcutsProvider>
            <CommandPalette
                open
                onOpenChange={vi.fn()}
                groups={[]}
                onNavigate={vi.fn()}
                recentStorageKey="test.palette.recent"
            />
        </ShortcutsProvider>,
    );

    const searchName = itLocale.commandPalette.placeholder;
    const search = screen.getByRole('combobox', { name: searchName });
    fireEvent.change(search, { target: { value: 'fattura' } });

    expect(screen.getByRole('combobox', { name: searchName })).toBe(search);
    expect((search as HTMLInputElement).value).toBe('fattura');
});

it('lists every page from the menus, the start of a name first, and no loose letter matches', () => {
    stubResizeObserver();
    // jsdom has no scrollIntoView, which cmdk calls on the selected row.
    Element.prototype.scrollIntoView = vi.fn();
    render(
        <ShortcutsProvider>
            <CommandPalette
                open
                onOpenChange={vi.fn()}
                groups={[
                    {
                        id: 'navigation',
                        heading: 'Pages',
                        items: navigationCommandPaletteItems([
                            { title: 'Users', href: '/users' },
                            { title: 'Projects', href: '/projects' },
                            {
                                title: 'Settings',
                                href: '/settings/profile',
                                items: [
                                    {
                                        title: 'Security',
                                        href: '/settings/security',
                                    },
                                ],
                            },
                        ]),
                    },
                ]}
                onNavigate={vi.fn()}
                recentStorageKey="test.palette.recent"
            />
        </ShortcutsProvider>,
    );

    fireEvent.change(screen.getByRole('combobox'), {
        target: { value: 'se' },
    });

    const optionNames = screen
        .getAllByRole('option')
        .map((option) => option.textContent);
    expect(optionNames).toEqual(['Settings', 'SecuritySettings']);
});
