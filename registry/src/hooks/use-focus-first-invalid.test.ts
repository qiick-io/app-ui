import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useFocusFirstInvalid } from '@/hooks/use-focus-first-invalid';

const focusFirstInvalidField = vi.fn();

vi.mock('@/lib/focus-first-invalid', () => ({
    focusFirstInvalidField: (...args: unknown[]) =>
        focusFirstInvalidField(...args),
}));

afterEach(() => {
    cleanup();
    focusFirstInvalidField.mockReset();
    vi.useRealTimers();
});

it('focuses when errors appear after paint', async () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "setTimeout"] });

    renderHook(() =>
        useFocusFirstInvalid(
            { ref: 'Choose a branch or tag that exists in this repository.' },
            { summary: 'Fix the highlighted fields' },
        ),
    );

    expect(focusFirstInvalidField).not.toHaveBeenCalled();

    await vi.runAllTimersAsync();

    expect(focusFirstInvalidField).toHaveBeenCalledWith({
        root: undefined,
        summary: 'Fix the highlighted fields',
    });
});

it('does nothing when there are no errors', async () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "setTimeout"] });

    renderHook(() => useFocusFirstInvalid({}));

    await vi.runAllTimersAsync();

    expect(focusFirstInvalidField).not.toHaveBeenCalled();
});
