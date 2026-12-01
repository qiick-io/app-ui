import { expect, it } from 'vitest';
import {
    navigationCommandPaletteItems,
    rankCommandPaletteMatch,
} from '@/lib/command-palette-search';

function rank(search: string, label: string, ...otherTexts: string[]) {
    return rankCommandPaletteMatch('nav:any', search, [label, ...otherTexts]);
}

it('ranks the start of a name above the start of a word, above text inside a word', () => {
    expect(rank('settings', 'Settings')).toBe(1);
    expect(rank('set', 'Settings')).toBeGreaterThan(
        rank('set', 'Reset password'),
    );
    expect(rank('set', 'Reset password')).toBe(rank('ser', 'Users'));
    expect(rank('set', 'Reset password')).toBeGreaterThan(0);
    expect(rank('ser', 'Users')).toBeGreaterThan(
        rank('ser', 'Alice', 'users@example.com'),
    );
    expect(rank('ser', 'Alice', 'users@example.com')).toBeGreaterThan(0);
});

it('does not match two letters inside a word, nor letters out of order', () => {
    // The reported bug: "se" listed Users and Projects next to Settings.
    expect(rank('se', 'Users')).toBe(0);
    expect(rank('se', 'Projects')).toBe(0);
    expect(rank('se', 'Settings')).toBeGreaterThan(0);
    expect(rank('se', 'Security', 'Settings')).toBeGreaterThan(0);
});

it('matches every typed word against the label and the trail, ignoring accents', () => {
    expect(rank('settings api', 'API keys', 'Settings')).toBe(0.6);
    expect(rank('sicurezza', 'Sicurézza')).toBe(1);
    expect(rank('settings billing', 'API keys', 'Settings')).toBe(0);
});

it('never matches the id', () => {
    expect(rankCommandPaletteMatch('nav:projects', 'nav', ['Projects'])).toBe(
        0,
    );
});

it('flattens nested menus with their trail, keeping a parent that shares its child URL', () => {
    const items = navigationCommandPaletteItems([
        { title: 'Projects', href: '/projects' },
        {
            title: 'Settings',
            href: '/settings/profile',
            items: [
                { title: 'Profile', href: '/settings/profile' },
                {
                    title: 'Security',
                    href: '/settings/security',
                    keywords: ['password'],
                },
            ],
        },
        { title: 'Admin', items: [{ title: 'Roles', href: '/roles' }] },
    ]);

    expect(
        items.map(({ id, label, description, href, keywords }) => ({
            id,
            label,
            description,
            href,
            keywords,
        })),
    ).toEqual([
        {
            id: 'nav:Projects',
            label: 'Projects',
            description: undefined,
            href: '/projects',
            keywords: undefined,
        },
        {
            id: 'nav:Settings',
            label: 'Settings',
            description: undefined,
            href: '/settings/profile',
            keywords: undefined,
        },
        {
            id: 'nav:Settings › Profile',
            label: 'Profile',
            description: 'Settings',
            href: '/settings/profile',
            keywords: undefined,
        },
        {
            id: 'nav:Settings › Security',
            label: 'Security',
            description: 'Settings',
            href: '/settings/security',
            keywords: ['password'],
        },
        {
            id: 'nav:Admin › Roles',
            label: 'Roles',
            description: 'Admin',
            href: '/roles',
            keywords: undefined,
        },
    ]);
});
