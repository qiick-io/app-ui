import { Link } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import Heading from '@/components/heading';
import {
    SettingsNavigation,
    settingsNavigationIcons,
} from '@/components/settings-navigation';
import { Separator } from '@/components/ui/separator';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { reportBugHref } from '@/lib/product-info';
import { edit as editAppearance } from '@/routes/appearance';
import { edit as editProfile } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import navigation from './settings-navigation.json';

/** Settings navigation and scroll pane shared across account and instance pages. */
export default function SettingsLayout({ children }: PropsWithChildren) {
    const { t } = useTranslation();
    const { isCurrentOrParentUrl } = useCurrentUrl();
    const links = {
        profile: {
            href: editProfile.url(),
            icon: settingsNavigationIcons.profile,
            isActive: isCurrentOrParentUrl(editProfile()),
        },
        security: {
            href: editSecurity.url(),
            icon: settingsNavigationIcons.security,
            isActive: isCurrentOrParentUrl(editSecurity()),
        },
        appearance: {
            href: editAppearance.url(),
            icon: settingsNavigationIcons.appearance,
            isActive: isCurrentOrParentUrl(editAppearance()),
        },
        'report-a-bug': {
            href: reportBugHref,
            icon: settingsNavigationIcons['report-a-bug'],
        },
    };

    return (
        <div className="settings-scroll-area flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-6 lg:overflow-hidden">
            <Heading
                title={t('settingsNavigation.title')}
                description={t('productSettings.description')}
            />

            <div className="flex flex-col lg:min-h-0 lg:flex-1 lg:flex-row lg:space-x-12">
                <aside className="w-full max-w-xl shrink-0 lg:w-48">
                    <SettingsNavigation
                        navigation={navigation}
                        links={links}
                        linkComponent={Link}
                    />
                </aside>

                <Separator className="my-6 shrink-0 lg:hidden" />

                <div
                    data-test="settings-content"
                    className="settings-scroll-area md:max-w-2xl lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
                >
                    <section className="max-w-xl space-y-12 pb-6">
                        {children}
                    </section>
                </div>
            </div>
        </div>
    );
}
