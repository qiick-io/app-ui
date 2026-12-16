import { afterEach, expect, it, vi } from 'vitest';
import {
    clampDatePickerPopoverHorizontally,
    datePickerHorizontalShiftPx,
    DATE_PICKER_VIEWPORT_PADDING_PX,
} from './date-picker';

afterEach(() => {
    vi.unstubAllGlobals();
    document.body.replaceChildren();
});

it('computes a rightward shift for left-edge overflow and a leftward shift for the right edge', () => {
    expect(
        datePickerHorizontalShiftPx(
            { left: -133, right: 117 },
            1200,
            DATE_PICKER_VIEWPORT_PADDING_PX,
        ),
    ).toBe(141);

    expect(
        datePickerHorizontalShiftPx(
            { left: 1100, right: 1350 },
            1200,
            DATE_PICKER_VIEWPORT_PADDING_PX,
        ),
    ).toBe(-158);

    expect(
        datePickerHorizontalShiftPx(
            { left: 40, right: 290 },
            1200,
            DATE_PICKER_VIEWPORT_PADDING_PX,
        ),
    ).toBe(0);
});

/**
 * Browser-edge geometry: the clamp must move the panel into the viewport with
 * CSS translate so Floating UI’s layout width (end-align) stays unchanged.
 */
it('clamps left and right edges with translate without growing layout width', async () => {
    vi.stubGlobal('innerWidth', 1200);

    const node = document.createElement('div');
    Object.defineProperty(node, 'offsetWidth', {
        configurable: true,
        get: () => 250,
    });
    document.body.appendChild(node);

    let left = -133;
    let right = 117;

    node.getBoundingClientRect = () =>
        ({
            x: left,
            y: 0,
            left,
            right,
            top: 0,
            bottom: 100,
            width: 250,
            height: 100,
            toJSON: () => ({}),
        }) as DOMRect;

    const release = clampDatePickerPopoverHorizontally(node);

    await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
            requestAnimationFrame(() => resolve());
        });
    });

    expect(node.style.translate).toBe('141px');
    expect(node.offsetWidth).toBe(250);

    left = 1100;
    right = 1350;
    window.dispatchEvent(new Event('resize'));

    await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
            requestAnimationFrame(() => resolve());
        });
    });

    expect(node.style.translate).toBe('-158px');
    expect(node.offsetWidth).toBe(250);

    release();
    expect(node.style.translate).toBe('');
});
