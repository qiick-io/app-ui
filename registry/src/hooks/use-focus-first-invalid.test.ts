import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useFocusFirstInvalid } from '@/hooks/use-focus-first-invalid';

const scheduleFocusFirstInvalidField = vi.fn(() => ({
    cancel: vi.fn(),
}));

vi.mock('@/lib/focus-first-invalid', () => ({
    scheduleFocusFirstInvalidField: (...args: unknown[]) =>
        scheduleFocusFirstInvalidField(...args),
}));

afterEach(() => {
    cleanup();
    scheduleFocusFirstInvalidField.mockClear();
    vi.useRealTimers();
});

it('schedules one focus when errors appear after processing', () => {
    const { rerender } = renderHook(
        ({ errors, isProcessing }) =>
            useFocusFirstInvalid(errors, {
                summary: 'Fix the highlighted fields',
                isProcessing,
            }),
        {
            initialProps: {
                errors: {} as Record<string, unknown>,
                isProcessing: true,
            },
        },
    );

    expect(scheduleFocusFirstInvalidField).not.toHaveBeenCalled();

    rerender({
        errors: {
            ref: 'Choose a branch or tag that exists in this repository.',
        },
        isProcessing: false,
    });

    expect(scheduleFocusFirstInvalidField).toHaveBeenCalledTimes(1);
    expect(scheduleFocusFirstInvalidField).toHaveBeenCalledWith(
        expect.objectContaining({
            summary: 'Fix the highlighted fields',
            description:
                'Choose a branch or tag that exists in this repository.',
        }),
    );
});

it('re-arms after a new submit even when the error text is unchanged', () => {
    const errors = {
        ref: 'Choose a branch or tag that exists in this repository.',
    };
    const { rerender } = renderHook(
        ({ isProcessing }) =>
            useFocusFirstInvalid(errors, {
                summary: 'Fix the highlighted fields',
                isProcessing,
            }),
        { initialProps: { isProcessing: true } },
    );

    rerender({ isProcessing: false });
    expect(scheduleFocusFirstInvalidField).toHaveBeenCalledTimes(1);

    const firstCall = scheduleFocusFirstInvalidField.mock.calls[0]?.[0] as {
        onComplete?: (focused: HTMLElement | null) => void;
    };
    firstCall.onComplete?.(null);

    rerender({ isProcessing: true });
    rerender({ isProcessing: false });

    expect(scheduleFocusFirstInvalidField).toHaveBeenCalledTimes(2);
});

it('does nothing when there are no errors', () => {
    renderHook(() => useFocusFirstInvalid({}));

    expect(scheduleFocusFirstInvalidField).not.toHaveBeenCalled();
});
