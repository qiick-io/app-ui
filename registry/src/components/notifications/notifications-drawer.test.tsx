import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import i18n from 'i18next';
import type { ComponentProps } from 'react';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { NotificationsBell } from '@/components/notifications/notifications-bell';
import { SidebarProvider } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import type {
    NotificationItem,
    NotificationsSource,
} from '@/lib/notifications-api';
import { toast } from '@/lib/toast';
import en from '../../../locales/en.json';
import { NotificationsDrawer } from './notifications-drawer';

vi.mock('@inertiajs/react', () => ({
    Link: ({ href, children, onClick, ...props }: ComponentProps<'a'>) => (
        <a
            {...props}
            href={href}
            onClick={(event) => {
                onClick?.(event);
                event.preventDefault();
            }}
        >
            {children}
        </a>
    ),
}));
vi.mock('@/lib/toast', () => ({ toast: { error: vi.fn() } }));

vi.hoisted(() => {
    vi.stubGlobal('matchMedia', () => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
    }));
});

beforeAll(async () => {
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    );
    await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { translation: en } },
    });
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

function makeSource(items: NotificationItem[]): NotificationsSource {
    return {
        fetchNotifications: async () => items,
        fetchUnreadCount: async () =>
            items.filter((item) => !item.isRead).length,
        markRead: vi.fn().mockResolvedValue(0),
    };
}

it('groups across an account midnight after DST and formats the same instant for both time views', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-03-29T22:15:00Z'));
    const source = makeSource([
        {
            id: 'today',
            title: 'Recent update',
            time: '2026-03-29T22:05:00Z',
            isRead: false,
        },
        {
            id: 'yesterday',
            title: 'Previous day',
            time: '2026-03-28T23:30:00Z',
            isRead: true,
        },
        {
            id: 'earlier',
            title: 'Earlier update',
            time: '2026-03-28T22:50:00Z',
            isRead: false,
        },
    ]);

    render(
        <TooltipProvider>
            <NotificationsDrawer
                open
                onOpenChange={vi.fn()}
                source={source}
                onUnreadCountChange={vi.fn()}
                timeZone="Europe/Berlin"
                dateTimePreferences={{ hourCycle: 'h23' }}
            />
        </TooltipProvider>,
    );
    const today = await screen.findByRole('region', { name: 'Today' });
    const timestamp = within(today).getByText('10 minutes ago');
    expect(timestamp.getAttribute('datetime')).toBe('2026-03-29T22:05:00Z');
    expect(timestamp.textContent).toContain('00:05');
    expect(
        within(screen.getByRole('region', { name: 'Yesterday' })).getByText(
            'Previous day',
        ),
    ).toBeTruthy();
    expect(
        within(screen.getByRole('region', { name: 'Earlier' })).getByText(
            'Earlier update',
        ),
    ).toBeTruthy();

    fireEvent.click(screen.getByText('Unread', { selector: 'button' }));
    expect(screen.queryByText('Previous day')).toBeNull();
    expect(screen.getByText('Earlier update')).toBeTruthy();
});

it('retries the same failed page and appends older unread items without duplicating an overlap', async () => {
    const time = '2026-03-29T15:00:00Z';
    const newest = { id: 'newest', title: 'Newest', time, isRead: true };
    const older = {
        id: 'older',
        title: 'Unread on page two',
        time,
        isRead: false,
    };
    const fetchNotificationsPage = vi
        .fn()
        .mockResolvedValueOnce({ items: [newest], nextPage: 2 })
        .mockRejectedValueOnce(new Error('Request failed'))
        .mockResolvedValueOnce({ items: [newest, older], nextPage: null });
    const source = { ...makeSource([]), fetchNotificationsPage };

    render(
        <TooltipProvider>
            <NotificationsDrawer
                open
                onOpenChange={vi.fn()}
                source={source}
                onUnreadCountChange={vi.fn()}
            />
        </TooltipProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    const retry = await screen.findByRole('button', { name: 'Retry' });
    expect(screen.getByText('Newest')).toBeTruthy();
    fireEvent.click(screen.getByText('Unread', { selector: 'button' }));
    expect(screen.queryByText('No unread notifications')).toBeNull();
    fireEvent.click(retry);

    expect(await screen.findByText('Unread on page two')).toBeTruthy();
    fireEvent.click(screen.getByText('All', { selector: 'button' }));
    expect(screen.getAllByText('Newest')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
    expect(fetchNotificationsPage.mock.calls).toEqual([[1], [2], [2]]);
});

it('opens a deep link with an optimistic badge and rolls back a failed read', async () => {
    const time = '2026-03-29T15:00:00Z';
    const write = Promise.withResolvers<number>();
    const source = {
        ...makeSource([
            {
                id: 'linked',
                title: 'Source update',
                link: '/repositories?source=42',
                time,
                isRead: false,
            },
            {
                id: 'unsafe',
                title: 'Invalid destination',
                link: 'javascript:example()',
                time,
                isRead: true,
            },
            {
                id: 'external',
                title: 'External destination',
                link: 'https://evil.example/phish',
                time,
                isRead: true,
            },
        ]),
        markRead: vi.fn().mockReturnValue(write.promise),
    };

    render(
        <TooltipProvider>
            <SidebarProvider>
                <NotificationsBell source={source} unreadCount={1} />
            </SidebarProvider>
        </TooltipProvider>,
    );
    fireEvent.click(
        screen.getByRole('button', { name: 'Notifications, 1 unread' }),
    );
    const link = await screen.findByRole('link', { name: 'Source update' });
    expect(link.getAttribute('href')).toBe('/repositories?source=42');
    expect(
        screen.queryByRole('link', { name: 'Invalid destination' }),
    ).toBeNull();
    expect(
        screen.queryByRole('link', { name: 'External destination' }),
    ).toBeNull();

    fireEvent.click(link);
    expect(source.markRead).toHaveBeenCalledExactlyOnceWith(['linked']);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeTruthy();

    await act(async () => write.reject(new Error('Request failed')));
    expect(toast.error).toHaveBeenCalledWith(en.notifications.updateFailed);
    fireEvent.click(
        screen.getByRole('button', { name: 'Notifications, 1 unread' }),
    );
    expect(
        await screen.findByRole('button', { name: 'Mark as read' }),
    ).toBeTruthy();
});

it('keeps the read toggle focusable while a mutation is in flight', async () => {
    const time = '2026-03-29T15:00:00Z';
    const write = Promise.withResolvers<number>();
    const source = {
        ...makeSource([
            {
                id: 'pending',
                title: 'Pending update',
                time,
                isRead: false,
            },
        ]),
        markRead: vi.fn().mockReturnValue(write.promise),
        markUnread: vi.fn().mockResolvedValue(1),
    };

    render(
        <TooltipProvider>
            <NotificationsDrawer
                open
                onOpenChange={vi.fn()}
                source={source}
                onUnreadCountChange={vi.fn()}
            />
        </TooltipProvider>,
    );

    const toggle = await screen.findByRole('button', { name: 'Mark as read' });
    toggle.focus();
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-disabled')).toBe('true');
    expect((toggle as HTMLButtonElement).disabled).toBe(false);
    expect(document.activeElement).toBe(toggle);

    await act(async () => write.resolve(0));
});
