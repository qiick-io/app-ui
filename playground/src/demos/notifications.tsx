import {
    CircleAlert,
    FileWarning,
    MessageCircle,
    ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { NotificationsBell } from '@/components/notifications/notifications-bell';
import { Button } from '@/components/ui/button';
import {
    Sidebar,
    SidebarFooter,
    SidebarProvider,
} from '@/components/ui/sidebar';
import type {
    NotificationItem,
    NotificationsSource,
} from '@/lib/notifications-api';

const MINUTE_MS = 60_000;

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
    {
        id: 'finding',
        icon: CircleAlert,
        tone: 'destructive',
        title: '30 new findings in Billing API',
        body: 'The nightly report raised 2 critical findings.',
        link: '#/',
        time: new Date(Date.now() - 5 * MINUTE_MS).toISOString(),
        isRead: false,
    },
    {
        id: 'chat',
        icon: MessageCircle,
        tone: 'info',
        title: 'New message',
        body: 'Anna: can you check the invoice export?',
        link: '#/chat',
        time: new Date(Date.now() - 50 * MINUTE_MS).toISOString(),
        isRead: false,
    },
    {
        id: 'zip',
        icon: FileWarning,
        tone: 'warning',
        title: 'Zip preparation failed',
        time: new Date(Date.now() - 26 * 60 * MINUTE_MS).toISOString(),
        isRead: true,
    },
    {
        id: 'key',
        icon: ShieldCheck,
        tone: 'success',
        title: 'API key rotated',
        body: 'The previous key has expired.',
        link: '#/settings',
        time: new Date(Date.now() - 3 * 24 * 60 * MINUTE_MS).toISOString(),
        isRead: false,
    },
];

/** An in-memory source standing in for the Laravel endpoints. */
function createDemoSource(): NotificationsSource & {
    failNextLoad: () => void;
} {
    let notifications = INITIAL_NOTIFICATIONS;
    let shouldFailNextLoad = false;
    const countUnread = () =>
        notifications.filter((notification) => !notification.isRead).length;
    const setRead = (ids: string[] | 'all', isRead: boolean) => {
        notifications = notifications.map((notification) =>
            ids === 'all' || ids.includes(notification.id)
                ? { ...notification, isRead }
                : notification,
        );

        return Promise.resolve(countUnread());
    };

    return {
        fetchNotifications: () => Promise.resolve(notifications.slice(0, 3)),
        fetchNotificationsPage: async (page) => {
            if (shouldFailNextLoad) {
                shouldFailNextLoad = false;

                throw new Error('Example request failed.');
            }

            return page === 1
                ? { items: notifications.slice(0, 3), nextPage: 2 }
                : { items: notifications.slice(3), nextPage: null };
        },
        fetchUnreadCount: () => Promise.resolve(countUnread()),
        markRead: (ids) => setRead(ids, true),
        markUnread: (ids) => setRead(ids, false),
        failNextLoad: () => {
            shouldFailNextLoad = true;
        },
    };
}

/** The bell in the sidebar footer opens a two-page drawer on the right. */
export default function NotificationsDemo() {
    const [source] = useState(createDemoSource);

    return (
        <div className="grid justify-items-start gap-3">
            <SidebarProvider className="min-h-0 w-auto">
                <Sidebar collapsible="none" className="rounded-md border">
                    <SidebarFooter>
                        <NotificationsBell
                            source={source}
                            unreadCount={3}
                            timeZone="Europe/Berlin"
                            dateTimePreferences={{
                                dateStyle: 'medium',
                                hourCycle: 'h23',
                            }}
                        />
                    </SidebarFooter>
                </Sidebar>
            </SidebarProvider>
            <Button
                type="button"
                variant="outline"
                onClick={source.failNextLoad}
            >
                Fail next load
            </Button>
        </div>
    );
}
