import { LoaderCircle, RefreshCw, Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { formatDateTime, formatNumber } from '@/lib/format';

export type ProgressiveLoadState = 'idle' | 'loading' | 'loaded';

export type ProgressiveLoadButtonProps = {
    state: ProgressiveLoadState;
    /** Items loaded so far. */
    loaded?: number;
    /** All items in scope, when known. */
    total?: number | null;
    /** When the last load finished (shown in the loaded state). */
    loadedAt?: Date | string | number | null;
    /** Starts a load (idle) or a fresh load (loaded: refresh). */
    onLoad: () => void;
    /** Stops a running load, keeping what has arrived. */
    onStop: () => void;
    /** `outline` as a secondary header action (default), `default` when it is the page's primary action. */
    variant?: 'outline' | 'default';
    className?: string;
};

/**
 * Page header action for progressively loaded content (graph nodes, batched lists). The button
 * itself carries the status, so the page needs no "Showing N of M" or "Loaded at" lines and no
 * progress bar over the content: Load → "Loading N of M" (click to stop) → "Loaded N · time"
 * (click to refresh).
 */
export function ProgressiveLoadButton({
    state,
    loaded = 0,
    total = null,
    loadedAt = null,
    onLoad,
    onStop,
    variant = 'outline',
    className,
}: ProgressiveLoadButtonProps) {
    const { t } = useTranslation();
    const counts = {
        loaded: formatNumber(loaded),
        total: total === null ? '' : formatNumber(total),
    };
    const isPartial = total !== null && loaded < total;

    if (state === 'loading') {
        const label = t(
            total === null
                ? 'progressiveLoad.loading'
                : 'progressiveLoad.loadingOfTotal',
            counts,
        );

        return (
            <Button
                type="button"
                variant={variant}
                className={className}
                aria-busy
                aria-label={`${label}. ${t('progressiveLoad.stop')}`}
                title={t('progressiveLoad.stop')}
                onClick={onStop}
            >
                <LoaderCircle
                    className="animate-spin motion-reduce:animate-none"
                    aria-hidden
                />
                <span className="tabular-nums">{label}</span>
            </Button>
        );
    }

    if (state === 'loaded') {
        const count = t(
            isPartial
                ? 'progressiveLoad.loadedOfTotal'
                : 'progressiveLoad.loaded',
            counts,
        );
        const time = loadedAt
            ? formatDateTime(loadedAt, { timeStyle: 'short' })
            : '';
        const label = time ? `${count} · ${time}` : count;

        return (
            <Button
                type="button"
                variant={variant}
                className={className}
                aria-label={`${label}. ${t('progressiveLoad.refresh')}`}
                title={t('progressiveLoad.refresh')}
                onClick={onLoad}
            >
                <RefreshCw aria-hidden />
                <span className="tabular-nums">{label}</span>
            </Button>
        );
    }

    return (
        <Button
            type="button"
            variant={variant}
            className={className}
            onClick={onLoad}
        >
            <Download aria-hidden />
            {t('progressiveLoad.load')}
        </Button>
    );
}
