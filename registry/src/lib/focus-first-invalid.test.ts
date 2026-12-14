import { afterEach, expect, it, vi } from 'vitest';
import {
    findFirstInvalidField,
    focusFirstInvalidField,
} from '@/lib/focus-first-invalid';

vi.mock('@/lib/live-announcer', () => ({
    announce: vi.fn(),
}));

vi.mock('@/lib/toast', () => ({
    toast: {
        message: vi.fn(),
        error: vi.fn(),
    },
}));

afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
});

it('finds the first aria-invalid control in document order', () => {
    const first = document.createElement('input');
    const second = document.createElement('input');
    first.setAttribute('aria-invalid', 'true');
    second.setAttribute('aria-invalid', 'true');
    document.body.append(first, second);

    expect(findFirstInvalidField()).toBe(first);
});

it('falls back to a focusable control inside data-invalid', () => {
    const field = document.createElement('div');
    const control = document.createElement('input');
    field.setAttribute('data-invalid', 'true');
    field.append(control);
    document.body.append(field);

    expect(findFirstInvalidField()).toBe(control);
});

it('scrolls, focuses and announces a summary for the first invalid field', async () => {
    const { announce } = await import('@/lib/live-announcer');
    const { toast } = await import('@/lib/toast');
    const control = document.createElement('input');
    control.setAttribute('aria-invalid', 'true');
    control.scrollIntoView = vi.fn();
    document.body.append(control);

    const focused = focusFirstInvalidField({
        summary: 'Fix the highlighted fields',
    });

    expect(focused).toBe(control);
    expect(document.activeElement).toBe(control);
    expect(control.scrollIntoView).toHaveBeenCalled();
    expect(announce).toHaveBeenCalledWith('Fix the highlighted fields', {
        politeness: 'assertive',
    });
    expect(toast.message).toHaveBeenCalled();
});
