import { useState } from 'react';
import { LoadingPreviewRegion } from '@/components/loading-preview-region';
import { Button } from '@/components/ui/button';

/**
 * Partial reload: prior content stays visible under a spinner overlay.
 */
export default function LoadingPreviewRegionDemo() {
    const [isLoading, setIsLoading] = useState(false);

    return (
        <div className="max-w-md space-y-4">
            <Button
                type="button"
                onClick={() => {
                    setIsLoading(true);
                    window.setTimeout(() => setIsLoading(false), 1500);
                }}
            >
                Simulate partial reload
            </Button>
            <LoadingPreviewRegion
                isLoading={isLoading}
                className="rounded-lg border p-6"
            >
                <p className="text-muted-foreground">
                    This block stays visible while loading; only the overlay
                    indicates progress.
                </p>
            </LoadingPreviewRegion>
        </div>
    );
}
