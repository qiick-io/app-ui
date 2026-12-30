import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { AppShell } from '@/components/app-shell';
import type { useSidebar } from '@/components/ui/sidebar';

/** The `sidebarOpen` prop of the page being rendered, as the server shared it. */
const page = vi.hoisted(() => ({ isSidebarOpenProp: true }));

vi.mock('@inertiajs/react', () => ({
    router: {
        on: (event: string, handler: EventListener) => {
            document.addEventListener(`inertia:${event}`, handler);

            return () =>
                document.removeEventListener(`inertia:${event}`, handler);
        },
    },
    usePage: () => ({ props: { sidebarOpen: page.isSidebarOpenProp } }),
}));

vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false }));

type LoadedDocument = {
    AppShell: typeof AppShell;
    useSidebar: typeof useSidebar;
};

/** Fresh modules are a full page load: nothing survives from the previous document. */
async function loadDocument(): Promise<LoadedDocument> {
    vi.resetModules();

    const { AppShell } = await import('@/components/app-shell');
    const { useSidebar } = await import('@/components/ui/sidebar');

    return { AppShell, useSidebar };
}

/** Renders one page the way products do: each page wraps itself in the layout, so a visit remounts it. */
function visitPage({ AppShell, useSidebar }: LoadedDocument): void {
    // Shows the sidebar state and toggles it, as the header trigger does.
    function SidebarProbe() {
        const { state, toggleSidebar } = useSidebar();

        return (
            <button type="button" onClick={toggleSidebar}>
                {state}
            </button>
        );
    }

    cleanup();
    render(
        <AppShell>
            <SidebarProbe />
        </AppShell>,
    );
}

function toggleSidebar(): void {
    fireEvent.click(screen.getByRole('button'));
}

function sidebarState(): string {
    return screen.getByRole('button').textContent ?? '';
}

beforeEach(() => {
    page.isSidebarOpenProp = true;
    document.cookie = 'sidebar_state=; max-age=0; path=/';
});

afterEach(cleanup);

it('keeps the collapsed sidebar across visits whose prop is stale, and after a reload', async () => {
    let loadedDocument = await loadDocument();
    visitPage(loadedDocument);
    toggleSidebar();

    expect(sidebarState()).toBe('collapsed');
    expect(document.cookie).toContain('sidebar_state=false');

    // Two visits to pages prefetched before the toggle, still carrying sidebarOpen: true.
    visitPage(loadedDocument);
    visitPage(loadedDocument);

    expect(sidebarState()).toBe('collapsed');

    // A reload gets the prop from the cookie the toggle wrote.
    page.isSidebarOpenProp = false;
    loadedDocument = await loadDocument();
    visitPage(loadedDocument);

    expect(sidebarState()).toBe('collapsed');
});

it('keeps the expanded sidebar across visits whose prop is a stale collapsed one', async () => {
    page.isSidebarOpenProp = false;
    const loadedDocument = await loadDocument();
    visitPage(loadedDocument);
    toggleSidebar();
    visitPage(loadedDocument);
    visitPage(loadedDocument);

    expect(sidebarState()).toBe('expanded');
});

it('restores lost focus after an Inertia visit and preserves a focused control', async () => {
    const { AppShell } = await loadDocument();
    const continueLabel = 'Continue';
    render(
        <AppShell>
            <main id="main-content" tabIndex={-1}>
                <button type="button">{continueLabel}</button>
            </main>
        </AppShell>,
    );

    const main = screen.getByRole('main');
    const control = screen.getByRole('button', { name: continueLabel });

    document.dispatchEvent(new Event('inertia:navigate'));
    await waitFor(() => expect(document.activeElement).toBe(main));

    control.focus();
    document.dispatchEvent(new Event('inertia:navigate'));
    await new Promise((resolve) => window.requestAnimationFrame(resolve));
    expect(document.activeElement).toBe(control);
});
