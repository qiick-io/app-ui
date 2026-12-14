import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import { useFocusFirstInvalid } from '@/hooks/use-focus-first-invalid';
import type { FocusFirstInvalidOptions } from '@/lib/focus-first-invalid';

type FocusSchedule = {
    cancel: () => void;
};

const { mockedScheduleFocusFirstInvalidField } = vi.hoisted(() => {
    const mockedScheduleFocusFirstInvalidField: Mock<
        (options: FocusFirstInvalidOptions) => FocusSchedule
    > = vi.fn(() => ({
        cancel: vi.fn(),
    }));

    return { mockedScheduleFocusFirstInvalidField };
});

vi.mock('@/lib/focus-first-invalid', () => ({
    scheduleFocusFirstInvalidField: mockedScheduleFocusFirstInvalidField,
}));

afterEach(() => {
    cleanup();
    mockedScheduleFocusFirstInvalidField.mockClear();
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

    expect(mockedScheduleFocusFirstInvalidField).not.toHaveBeenCalled();

    rerender({
        errors: {
            ref: 'Choose a branch or tag that exists in this repository.',
        },
        isProcessing: false,
    });

    expect(mockedScheduleFocusFirstInvalidField).toHaveBeenCalledTimes(1);
    expect(mockedScheduleFocusFirstInvalidField).toHaveBeenCalledWith(
        expect.objectContaining({
            summary: 'Fix the highlighted fields',
            description:
                'Choose a branch or tag that exists in this repository.',
        }),
    );

    mockedScheduleFocusFirstInvalidField.mock.calls[0]?.[0].onComplete?.(null);
    rerender({
        errors: {
            ref: 'Choose a branch or tag that exists in this repository.',
        },
        isProcessing: false,
    });

    expect(mockedScheduleFocusFirstInvalidField).toHaveBeenCalledTimes(1);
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
    expect(mockedScheduleFocusFirstInvalidField).toHaveBeenCalledTimes(1);

    const firstCallOptions =
        mockedScheduleFocusFirstInvalidField.mock.calls[0]?.[0];
    firstCallOptions?.onComplete?.(null);

    rerender({ isProcessing: true });
    rerender({ isProcessing: false });

    expect(mockedScheduleFocusFirstInvalidField).toHaveBeenCalledTimes(2);
});

it('does nothing when there are no errors', () => {
    renderHook(() => useFocusFirstInvalid({}));

    expect(mockedScheduleFocusFirstInvalidField).not.toHaveBeenCalled();
});
