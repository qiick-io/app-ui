import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useFilterBarVisit } from '@/hooks/use-filter-bar-visit';

const routerGet = vi.fn();

vi.mock('@inertiajs/react', () => ({
    router: {
        get: (...argumentsList: unknown[]) => routerGet(...argumentsList),
    },
}));

describe('useFilterBarVisit', () => {
    beforeEach(() => {
        routerGet.mockReset();
        window.history.replaceState({}, '', '/exceptions?search=old&page=2');
    });

    it('cancels the in-flight Inertia visit when the abort signal fires', () => {
        const cancel = vi.fn();
        routerGet.mockImplementation(
            (
                _url: string,
                _data: unknown,
                options: {
                    onCancelToken: (token: { cancel: () => void }) => void;
                },
            ) => {
                options.onCancelToken({ cancel });
            },
        );

        const { result } = renderHook(() =>
            useFilterBarVisit({ only: ['exceptionInbox'] }),
        );
        const abortController = new AbortController();

        act(() => {
            result.current({ search: 'users' }, abortController.signal);
        });

        expect(routerGet).toHaveBeenCalledTimes(1);
        expect(cancel).not.toHaveBeenCalled();

        act(() => {
            abortController.abort();
        });

        expect(cancel).toHaveBeenCalledTimes(1);
    });

    it('does not start a visit when the signal is already aborted', () => {
        const { result } = renderHook(() => useFilterBarVisit());
        const abortController = new AbortController();
        abortController.abort();

        act(() => {
            result.current({ search: 'users' }, abortController.signal);
        });

        expect(routerGet).not.toHaveBeenCalled();
    });

    it('does not cancel an in-flight visit when a pre-aborted signal arrives', () => {
        const cancel = vi.fn();
        routerGet.mockImplementation(
            (
                _url: string,
                _data: unknown,
                options: {
                    onCancelToken: (token: { cancel: () => void }) => void;
                },
            ) => {
                options.onCancelToken({ cancel });
            },
        );

        const { result } = renderHook(() => useFilterBarVisit());
        const liveController = new AbortController();

        act(() => {
            result.current({ search: 'users' }, liveController.signal);
        });

        expect(routerGet).toHaveBeenCalledTimes(1);

        const abortedController = new AbortController();
        abortedController.abort();

        act(() => {
            result.current({ search: 'other' }, abortedController.signal);
        });

        expect(cancel).not.toHaveBeenCalled();
        expect(routerGet).toHaveBeenCalledTimes(1);
    });
});
