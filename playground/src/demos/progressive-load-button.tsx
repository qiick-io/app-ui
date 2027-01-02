import { useEffect, useState } from 'react';
import { ProgressiveLoadButton } from '@/components/admin/progressive-load-button';
import type { ProgressiveLoadState } from '@/components/admin/progressive-load-button';
import { Button } from '@/components/ui/button';

const TOTAL = 1000;
const BATCH = 200;

/** Header actions of a progressively loaded page: the status lives in the secondary button, left of the primary. */
export default function ProgressiveLoadButtonDemo() {
    const [state, setState] = useState<ProgressiveLoadState>('idle');
    const [loaded, setLoaded] = useState(0);
    const [loadedAt, setLoadedAt] = useState<Date | null>(null);

    useEffect(() => {
        if (state !== 'loading') {
            return undefined;
        }

        if (loaded >= TOTAL) {
            setState('loaded');
            setLoadedAt(new Date());

            return undefined;
        }

        const timer = window.setTimeout(
            () => setLoaded((count) => Math.min(count + BATCH, TOTAL)),
            500,
        );

        return () => window.clearTimeout(timer);
    }, [state, loaded]);

    return (
        <div className="flex items-center justify-end gap-2">
            <ProgressiveLoadButton
                state={state}
                loaded={loaded}
                total={TOTAL}
                loadedAt={loadedAt}
                onLoad={() => {
                    setLoaded(0);
                    setState('loading');
                }}
                onStop={() => {
                    setState('loaded');
                    setLoadedAt(new Date());
                }}
            />
            <Button type="button">Add source</Button>
        </div>
    );
}
