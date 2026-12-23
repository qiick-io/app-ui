import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { TooltipProvider } from '@/components/ui/tooltip';

const page = vi.hoisted(() => ({ url: '/' }));

vi.mock('@inertiajs/react', () => ({
    Link: ({
        href,
        children,
    }: {
        href: string | { url: string };
        children: ReactNode;
    }) => <a href={typeof href === 'string' ? href : href.url}>{children}</a>,
    usePage: () => ({ url: page.url }),
}));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

const trail = [
    { title: 'Clients', href: '/clients' },
    { title: 'Acme', href: '/clients/1/products' },
    {
        title: 'Products',
        href: { url: '/clients/1/products', method: 'get' as const },
    },
];

/** The names of the items that stay visible below `sm`. */
function phoneItems(url: string, breadcrumbs = trail): (string | null)[] {
    page.url = url;
    render(
        <TooltipProvider>
            <Breadcrumbs breadcrumbs={breadcrumbs} />
        </TooltipProvider>,
    );

    return screen
        .getAllByRole('listitem')
        .filter((item) => !item.className.includes('max-sm:hidden'))
        .map((item) => item.textContent);
}

afterEach(cleanup);

it('goes back past an ancestor that links to the current page', () => {
    expect(phoneItems('/clients/1/products?search=portal')).toEqual([
        'a11y.backTo Clients',
    ]);
});

it('goes back to the nearest ancestor on another URL', () => {
    expect(phoneItems('/clients/1/products/2')).toEqual(['a11y.backTo Acme']);
});

it('ignores the origin of an absolute link', () => {
    expect(
        phoneItems('/clients', [
            { title: 'Home', href: 'https://app.test/' },
            { title: 'Clients', href: 'https://app.test/clients' },
            { title: 'All', href: '/clients' },
        ]),
    ).toEqual(['a11y.backTo Home']);
});

it('shows the page title when there is nowhere to go back to', () => {
    expect(
        phoneItems('/settings/profile', [
            { title: 'Settings', href: '/settings/profile' },
            { title: 'Profile', href: '/settings/profile' },
        ]),
    ).toEqual(['Profile']);
});
