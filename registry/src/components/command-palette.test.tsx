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

function renderPaletteWithSettingsAndRoleSearch(onNavigate = vi.fn()) {
    stubResizeObserver();
    Element.prototype.scrollIntoView = vi.fn();

    return render(
        <ShortcutsProvider>
            <CommandPalette
                open
                onOpenChange={vi.fn()}
                groups={[
                    {
                        id: 'pages',
                        heading: 'Pages',
                        items: navigationCommandPaletteItems([
                            { title: 'Settings', href: '/settings' },
                        ]),
                    },
                ]}
                search={async () => [
                    {
                        id: 'roles',
                        heading: 'Roles',
                        items: [
                            {
                                id: 'role:7',
                                label: 'Secret role',
                                href: '/settings/roles/7/edit',
                            },
                        ],
                    },
                ]}
                onNavigate={onNavigate}
                recentStorageKey="test.palette.recent"
            />
        </ShortcutsProvider>,
    );
}

it('remembers only the ids of pages, never a server record', async () => {
    localStorage.removeItem('test.palette.recent');
    const onNavigate = vi.fn();
    renderPaletteWithSettingsAndRoleSearch(onNavigate);

    fireEvent.change(screen.getByRole('combobox'), {
        target: { value: 'secret' },
    });
    fireEvent.click(await screen.findByRole('option', { name: /Secret role/ }));
    expect(onNavigate).toHaveBeenCalledWith('/settings/roles/7/edit');
    expect(localStorage.getItem('test.palette.recent')).toBeNull();

    fireEvent.change(screen.getByRole('combobox'), {
        target: { value: 'settings' },
    });
    fireEvent.click(screen.getByRole('option', { name: 'Settings' }));
    expect(
        JSON.parse(localStorage.getItem('test.palette.recent') ?? ''),
    ).toEqual(['nav:Settings']);
});

it('shows a stored recent only while the current pages have it, with its current label', () => {
    // A labelled record from an earlier version or another account, and a
    // page this user no longer sees.
    localStorage.setItem(
        'test.palette.recent',
        JSON.stringify([
            {
                id: 'role:7',
                label: 'Secret role',
                href: '/settings/roles/7/edit',
            },
            'nav:Admin',
            'nav:Settings',
        ]),
    );
    renderPaletteWithSettingsAndRoleSearch();

    expect(screen.getByText(itLocale.commandPalette.recent)).toBeTruthy();
    expect(
        screen.getAllByRole('option').map((option) => option.textContent),
    ).toEqual(['Settings', 'Settings']);
    expect(document.body.textContent).not.toContain('Secret role');
    expect(document.body.textContent).not.toContain('Admin');
});
