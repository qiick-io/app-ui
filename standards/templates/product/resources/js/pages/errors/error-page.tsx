import { Head, router } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';
import { ErrorPage } from '@/components/error-page';
import { PageLayout } from '@/components/layout/page-layout';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import { dashboard, login } from '@/routes';

type ProductErrorPageProps = {
    status: 403 | 404 | 500 | 503;
    isSignedIn: boolean;
    requestId?: string;
    /** False after a form post or other change: a retry would repeat it as a GET. */
    isRetryable?: boolean;
};

/** Wrap the shared error content in the layout appropriate for the viewer. */
export default function ProductErrorPage({
    status,
    isSignedIn,
    requestId,
    isRetryable = false,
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
            {/* A server failure may pass: retry the same page. After a change, the recovery link stays the only action. */}
            {status >= 500 && isRetryable && (
                <div className="flex justify-center">
                    <Button variant="outline" onClick={() => router.reload()}>
                        {t('errors.tryAgain')}
                    </Button>
                </div>
            )}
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
