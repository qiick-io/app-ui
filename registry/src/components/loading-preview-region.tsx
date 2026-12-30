import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

type LoadingPreviewRegionProps = {
    children: ReactNode;
    /** True while new data is loading (partial reload, live preview). */
    isLoading: boolean;
    /**
     * When set, exposed to assistive tech as the live status while loading
     * (defaults to the shared loading string).
     */
    loadingAnnouncement?: string;
    className?: string;
};

/**
 * Keeps the previous content visible during a reload and shows a centred
 * spinner overlay instead of swapping to an empty skeleton (live previews,
 * Inertia partial reloads). Sets `aria-busy` on the region.
 */
export function LoadingPreviewRegion({
    children,
    isLoading,
    loadingAnnouncement,
    className,
}: LoadingPreviewRegionProps) {
    const { t } = useTranslation();
    const announcement = loadingAnnouncement ?? t('a11y.loading');
    const [liveMessage, setLiveMessage] = useState('');

    useEffect(() => {
        if (isLoading) {
            setLiveMessage(announcement);
        } else {
            setLiveMessage('');
        }
    }, [announcement, isLoading]);

    return (
        <>
            <span className="sr-only" aria-live="polite" aria-atomic="true">
                {liveMessage}
            </span>
            <div
                className={cn('relative', className)}
                aria-busy={isLoading || undefined}
            >
                {children}
                {isLoading ? (
                    <div
                        className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-background/60 backdrop-blur-[1px]"
                        aria-hidden="true"
                    >
                        <Spinner className="size-8" />
                    </div>
                ) : null}
            </div>
        </>
    );
}
