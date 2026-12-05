import { Head } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';
import { ErrorPage } from '@/components/error-page';
import { PageLayout } from '@/components/layout/page-layout';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import { dashboard, login } from '@/routes';

type ProductErrorPageProps = {
    status: 403 | 404 | 500 | 503;
    isSignedIn: boolean;
    requestId?: string;
};

/** Wrap the shared error content in the layout appropriate for the viewer. */
export default function ProductErrorPage({
    status,
    isSignedIn,
    requestId,
}: ProductErrorPageProps) {
    const { t } = useTranslation();
    const title = t(`errors.${status}.title`);
    const content = (
        <>
            <Head title={title} />
            <ErrorPage
                status={status}
                isSignedIn={isSignedIn}
                recoveryHref={isSignedIn ? dashboard.url() : login.url()}
                requestId={requestId}
            />
        </>
    );

    if (!isSignedIn) {
        return <AuthLayout>{content}</AuthLayout>;
    }

    return (
        <AppLayout breadcrumbs={[{ title, href: dashboard() }]}>
            <PageLayout>{content}</PageLayout>
        </AppLayout>
    );
}
