import {
    SettingsNavigation,
    settingsNavigationIcons,
} from '@/components/settings-navigation';
import { SidebarProvider } from '@/components/ui/sidebar';
import navigation from '../screens/settings-navigation.json';

/** The settings menu renders only the links available to the current user. */
export default function SettingsNavigationDemo() {
    return (
        <SidebarProvider className="min-h-0">
            <SettingsNavigation
                navigation={navigation}
                links={{
                    profile: {
                        href: '#/settings',
                        icon: settingsNavigationIcons.profile,
                    },
                    sessions: {
                        href: '#/settings',
                        icon: settingsNavigationIcons.sessions,
                    },
                    general: {
                        href: '#/settings',
                        icon: settingsNavigationIcons.general,
                        isActive: true,
                    },
                    'report-a-bug': {
                        href: '#/settings',
                        icon: settingsNavigationIcons['report-a-bug'],
                    },
                }}
            />
        </SidebarProvider>
    );
}
