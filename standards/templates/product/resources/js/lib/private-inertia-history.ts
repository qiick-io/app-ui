/**
 * Revalidate private history on the server before it can restore a revoked session.
 */
export function installPrivateInertiaHistoryGuard(clearHistory: () => void) {
    const navigation = window.performance.getEntriesByType('navigation')[0] as
        PerformanceNavigationTiming | undefined;

    if (navigation?.type === 'back_forward') {
        clearHistory();
    }

    function reloadFromServer(event: Event) {
        event.stopImmediatePropagation();
        document.documentElement.hidden = true;
        clearHistory();
        window.location.reload();
    }

    window.addEventListener(
        'popstate',
        (event) => {
            // Inertia 2 and 3 store encrypted entries as an ArrayBuffer.
            if (event.state?.page instanceof ArrayBuffer) {
                reloadFromServer(event);
            }
        },
        true,
    );
    window.addEventListener('pagehide', (event) => {
        if (event.persisted) {
            document.documentElement.hidden = true;
        }
    });
    window.addEventListener(
        'pageshow',
        (event) => {
            if (event.persisted) {
                reloadFromServer(event);
            }
        },
        true,
    );
}
