import { router, usePage } from '@inertiajs/react';
import { NavUser } from '@/components/nav-user';
import { UserMenuContent } from '@/components/user-menu-content';
import { useAppearance } from '@/hooks/use-appearance';
import { useMobileNavigation } from '@/hooks/use-mobile-navigation';
import { reportBugHref } from '@/lib/product-info';
import { logout } from '@/routes';
import { edit as editProfile } from '@/routes/profile';

/** Bind the shared user menu to this application's Fortify and profile routes. */
export function ProductUserMenuContent() {
    const { user } = usePage().props.auth;
    const closeMobileNavigation = useMobileNavigation();
    const { appearance, updateAppearance } = useAppearance();

    if (!user) {
        return null;
    }

    return (
        <UserMenuContent
            user={user}
            settingsHref={editProfile()}
            logoutHref={logout()}
            reportBugHref={reportBugHref}
            onNavigate={closeMobileNavigation}
            onLogout={() => router.flushAll()}
            appearance={{ value: appearance, onChange: updateAppearance }}
        />
    );
}

/** Compose the sidebar trigger with the product's user menu. */
export function ProductNavUser() {
    const { user } = usePage().props.auth;

    return (
        <NavUser
            user={user}
            version={import.meta.env.VITE_APP_VERSION || 'dev'}
        >
            <ProductUserMenuContent />
        </NavUser>
    );
}
