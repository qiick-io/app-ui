import { afterEach, expect, it, vi } from 'vitest';
import {
    findFirstInvalidField,
    focusFirstInvalidField,
    scheduleFocusFirstInvalidField,
} from '@/lib/focus-first-invalid';

vi.mock('@/lib/live-announcer', () => ({
    announce: vi.fn(),
}));

afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
});

it('finds the first aria-invalid primary control in document order', () => {
    const first = document.createElement('input');
    const second = document.createElement('input');
    first.setAttribute('aria-invalid', 'true');
    second.setAttribute('aria-invalid', 'true');
    document.body.append(first, second);

    expect(findFirstInvalidField()).toBe(first);
});

it('falls back to a primary control inside data-invalid="true"', () => {
    const field = document.createElement('div');
    const help = document.createElement('button');
    const control = document.createElement('input');
    field.setAttribute('data-invalid', 'true');
    help.type = 'button';
    field.append(help, control);
    document.body.append(field);

    expect(findFirstInvalidField()).toBe(control);
});

it('skips data-invalid="false" and closed or hidden ancestors', () => {
    const validLooking = document.createElement('div');
    const validInput = document.createElement('input');
    validLooking.setAttribute('data-invalid', 'false');
    validLooking.append(validInput);

    const details = document.createElement('details');
    const hiddenInvalid = document.createElement('input');
    hiddenInvalid.setAttribute('aria-invalid', 'true');
    details.append(hiddenInvalid);

    const visible = document.createElement('input');
    visible.setAttribute('aria-invalid', 'true');

    document.body.append(validLooking, details, visible);

    expect(findFirstInvalidField()).toBe(visible);
});

it('scrolls with instant behavior under reduced motion and announces once', async () => {
    const { announce } = await import('@/lib/live-announcer');
    vi.stubGlobal(
        'matchMedia',
        vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn() }),
    );
    const control = document.createElement('input');
    control.setAttribute('aria-invalid', 'true');
    control.scrollIntoView = vi.fn();
    document.body.append(control);

    const focused = focusFirstInvalidField({
        summary: 'Fix the highlighted fields',
        description: 'Branch is required.',
    });

    expect(focused).toBe(control);
    expect(document.activeElement).toBe(control);
    expect(control.scrollIntoView).toHaveBeenCalledWith(
        expect.objectContaining({ behavior: 'instant' }),
    );
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith(
        'Fix the highlighted fields. Branch is required.',
        { politeness: 'assertive' },
    );
});

it('schedules a single focus attempt after paint', async () => {
    const { announce } = await import('@/lib/live-announcer');
    const frameCallbacks: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
        frameCallbacks.push(callback);

        return frameCallbacks.length;
    });

    const control = document.createElement('input');
    control.setAttribute('aria-invalid', 'true');
    control.scrollIntoView = vi.fn();
    document.body.append(control);

    let completed: HTMLElement | null | undefined;
    scheduleFocusFirstInvalidField({
        summary: 'Fix the highlighted fields',
        getRoot: () => document,
        onComplete: (focused) => {
            completed = focused;
        },
    });

    expect(announce).not.toHaveBeenCalled();
    expect(frameCallbacks).toHaveLength(1);

    frameCallbacks.shift()?.(0);
    expect(frameCallbacks).toHaveLength(1);
    frameCallbacks.shift()?.(0);

    expect(completed).toBe(control);
    expect(announce).toHaveBeenCalledTimes(1);
});

it('waits until waitUntil is true before focusing once', async () => {
    const { announce } = await import('@/lib/live-announcer');
    const frameCallbacks: FrameRequestCallback[] = [];
    const timeoutCallbacks: Array<() => void> = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
        frameCallbacks.push(callback);

        return frameCallbacks.length;
    });
    vi.stubGlobal('setTimeout', ((handler: TimerHandler) => {
        if (typeof handler === 'function') {
            timeoutCallbacks.push(handler as () => void);
        }

        return timeoutCallbacks.length;
    }) as typeof setTimeout);

    const control = document.createElement('input');
    control.setAttribute('aria-invalid', 'true');
    control.scrollIntoView = vi.fn();
    document.body.append(control);

    let isReady = false;
    let completed: HTMLElement | null | undefined;
    scheduleFocusFirstInvalidField({
        summary: 'Fix the highlighted fields',
        waitUntil: () => isReady,
        onComplete: (focused) => {
            completed = focused;
        },
    });

    frameCallbacks.shift()?.(0);
    frameCallbacks.shift()?.(0);
    expect(announce).not.toHaveBeenCalled();
    expect(timeoutCallbacks).toHaveLength(1);

    isReady = true;
    timeoutCallbacks.shift()?.();

    expect(completed).toBe(control);
    expect(announce).toHaveBeenCalledTimes(1);
});

it('focuses and describes the first reachable field without a completion callback', async () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'setTimeout'] });
    document.body.innerHTML = `
        <div inert><input aria-invalid="true"></div>
        <input id="model" aria-invalid="true" aria-describedby="model-error">
        <p id="model-error" data-slot="field-error">Enter a model.</p>
        <input id="input-price" aria-invalid="true">
    `;
    const model = document.getElementById('model') as HTMLInputElement;
    model.scrollIntoView = vi.fn();

    scheduleFocusFirstInvalidField({
        errors: { 'input-price': 'Enter the input price.' },
    });
    await vi.runAllTimersAsync();

    expect(document.activeElement).toBe(model);
    expect(model.scrollIntoView).toHaveBeenCalledOnce();
    const { announce } = await import('@/lib/live-announcer');
    expect(announce).toHaveBeenCalledExactlyOnceWith('Enter a model.', {
        politeness: 'assertive',
    });
});

it('does not focus controls or fallback summaries outside the supplied root', () => {
    document.body.innerHTML = `
        <input aria-invalid="true">
        <div id="summary" tabindex="-1">Enter a model.</div>
        <form></form>
    `;
    const form = document.querySelector('form');

    expect(focusFirstInvalidField({ getRoot: () => null })).toBeNull();
    expect(
        focusFirstInvalidField({ root: form, fallbackSelector: '#summary' }),
    ).toBeNull();
});
