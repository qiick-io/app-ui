import { Head } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';
import { SetupClosed } from '@/components/auth/setup-closed';
import { login } from '@/routes';

/** Once the first owner exists the ordinary auth layout directs users to sign-in. */
export default function ClosedSetupPage() {
    const { t } = useTranslation();

    return (
        <>
            <Head title={t('setupClosed.title')} />
            <SetupClosed signInHref={login.url()} />
        </>
    );
}
