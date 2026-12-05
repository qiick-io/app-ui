import { Bug, History, Info, User } from 'lucide-react';
import { SettingsNavigation } from '@/components/settings-navigation';
import { SidebarProvider } from '@/components/ui/sidebar';
import navigation from '../screens/settings-navigation.json';

/** The settings menu renders only the links available to the current user. */
export default function SettingsNavigationDemo() {
    return (
        <SidebarProvider className="min-h-0">
            <SettingsNavigation
                navigation={navigation}
                links={{
                    profile: { href: '#/settings', icon: User },
                    sessions: { href: '#/settings', icon: History },
                    general: { href: '#/settings', icon: Info, isActive: true },
                    'report-a-bug': { href: '#/settings', icon: Bug },
                }}
            />
        </SidebarProvider>
    );
}
