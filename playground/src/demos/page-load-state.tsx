import { useState } from 'react';
import { PageLoadState } from '@/components/admin/page-load-state';

/** Show both placeholder layouts and retry the simulated list request. */
export default function PageLoadStateDemo() {
    const [hasLoaded, setHasLoaded] = useState(false);

    return (
        <div className="space-y-4">
            <PageLoadState state="loading" layout="list" />
            <PageLoadState state="loading" layout="grid" />
            {hasLoaded ? (
                <p role="status">Results loaded.</p>
            ) : (
                <PageLoadState
                    state="error"
                    onRetry={() => setHasLoaded(true)}
                />
            )}
        </div>
    );
}
