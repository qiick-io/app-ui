import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import {
    ActivityHeatmap,
    groupHeatmapDays,
    heatmapStepLimits,
} from '@/components/charts/activity-heatmap';

beforeAll(() => {
    globalThis.ResizeObserver ??= class {
        observe() {}
        unobserve() {}
        disconnect() {}
    };
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

const DAYS = Array.from(
    { length: 8 },
    (_, dayIndex) => `2026-12-0${dayIndex + 1}`,
);

/** The last `dayCount` days of the same data, as after a change of period. */
function heatmap(dayCount = DAYS.length) {
    return (
        <ActivityHeatmap
            title="Served"
            days={DAYS.slice(-dayCount)}
            rows={[
                {
                    key: 'billing',
                    label: 'Billing',
                    values: [null, 0, 1, 2, 3, 4, 5, 200].slice(-dayCount),
                    total: 215,
                    children: [
                        {
                            key: 'refunds',
                            label: 'Refunds',
                            values: [null, 0, 1, 2, 3, 4, 5, 200].slice(
                                -dayCount,
                            ),
                            total: 215,
                            href: '/items/refunds',
                        },
                    ],
                },
                {
                    key: 'legal',
                    label: 'Legal',
                    values: [null, 0, 0, 0, 0, 0, 0, 1].slice(-dayCount),
                    total: 1,
                },
            ]}
            rowHeader="Area"
            totalHeader="Total"
            formatPeriod={(from, to) =>
                from === to
                    ? from.slice(-2)
                    : `${from.slice(-2)}-${to.slice(-2)}`
            }
            formatValue={(value) => `${value} served`}
            labels={{
                scale: 'Scale',
                notMeasured: 'Not measured',
                hint: 'Hint',
                toggle: (rowLabel) => `Details of ${rowLabel}`,
            }}
        />
    );
}

const renderHeatmap = () => render(heatmap());

it('gives every count one step, the highest count the last one, and a small maximum fewer steps', () => {
    expect(heatmapStepLimits(0)).toEqual([0, 0, 0, 0, 0]);
    expect(heatmapStepLimits(1)).toEqual([0, 0, 0, 0, 1]);
    expect(heatmapStepLimits(200)).toEqual([2, 7, 23, 69, 200]);
});

it('sums days into weeks from the last day back and keeps an unmeasured week empty', () => {
    expect(groupHeatmapDays([null, 1, 2, 3, 4, 5, 6, null], 7)).toEqual([
        null,
        21,
    ]);
    expect(groupHeatmapDays([null, 0, 2], 1)).toEqual([null, 0, 2]);
});

it('names each cell and tells a day without data from a zero', () => {
    renderHeatmap();

    const unmeasured = screen.getByRole('gridcell', {
        name: 'Billing, 01, Not measured',
    });
    const zero = screen.getByRole('gridcell', {
        name: 'Billing, 02, 0 served',
    });

    expect(unmeasured.className).toContain('border-dashed');
    expect(zero.className).not.toContain('border-dashed');
    expect(
        screen.getByRole('gridcell', { name: 'Billing, 08, 200 served' })
            .className,
    ).toMatch(/bg-chart-1(\s|$)/);
});

const press = (key: string, options = {}) =>
    fireEvent.keyDown(document.activeElement!, { key, ...options });
const focusedName = () =>
    document.activeElement?.getAttribute('aria-label') ??
    document.activeElement?.textContent;

it('is one tab stop whose arrow keys reach every button, link, cell and total', () => {
    renderHeatmap();
    const grid = screen.getByRole('grid', { name: 'Served' });
    const tabStops = () => [...grid.querySelectorAll('[tabindex="0"]')];
    const focusable = () =>
        [...grid.querySelectorAll<HTMLElement>('a, button, [tabindex]')].filter(
            (element) => element.tabIndex === 0,
        );

    expect(focusable()).toEqual([
        screen.getByRole('button', { name: 'Details of Billing' }),
    ]);
    focusable()[0]!.focus();
    fireEvent.click(document.activeElement!);

    press('ArrowRight');
    expect(focusedName()).toBe('Billing, 01, Not measured');
    press('ArrowRight');
    expect(focusedName()).toBe('Billing, 02, 0 served');
    expect(tabStops()).toEqual([document.activeElement]);
    expect(focusable()).toEqual([document.activeElement]);

    // Down keeps the day, and the link is reached before the first day.
    press('ArrowDown');
    expect(focusedName()).toBe('Refunds, 02, 0 served');
    press('Home');
    expect(document.activeElement).toBe(
        screen.getByRole('link', { name: 'Refunds' }),
    );
    press('ArrowDown');
    expect(document.activeElement).toBe(
        screen.getByRole('rowheader', { name: 'Legal' }),
    );
    press('ArrowUp');
    press('End');
    expect(document.activeElement).toBe(
        screen.getByRole('gridcell', { name: 'Refunds, Total, 215' }),
    );
    press('ArrowLeft');
    expect(focusedName()).toBe('Refunds, 08, 200 served');
    expect(screen.getByText('Refunds, 08, 200 served')).toBeTruthy();

    press('End', { ctrlKey: true });
    expect(focusedName()).toBe('Legal, Total, 1');
    press('ArrowDown');
    press('ArrowRight');
    expect(focusedName()).toBe('Legal, Total, 1');
    press('Home', { ctrlKey: true });
    expect(focusedName()).toBe('Details of Billing');
});

it('leaves the shortcuts of the browser alone', () => {
    renderHeatmap();
    screen.getByRole('button', { name: 'Details of Billing' }).focus();

    // fireEvent returns false once the default is prevented.
    expect(press('ArrowLeft', { altKey: true })).toBe(true);
    expect(press('Tab')).toBe(true);
    expect(press('ArrowRight')).toBe(false);
});

it('keeps focus on the same date when days become weeks and back', () => {
    let width = 800;
    let resize = () => {};
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(
        () => width,
    );
    vi.stubGlobal(
        'ResizeObserver',
        class {
            constructor(callback: () => void) {
                resize = callback;
            }
            observe() {}
            disconnect() {}
        },
    );
    renderHeatmap();
    screen.getByRole('gridcell', { name: 'Billing, 05, 3 served' }).focus();

    width = 320;
    act(() => resize());
    expect(focusedName()).toBe('Billing, 02-08, 215 served');
    width = 800;
    act(() => resize());
    expect(focusedName()).toBe('Billing, 05, 3 served');
    vi.unstubAllGlobals();
});

it('keeps exactly one tab stop, on the nearest day, when the period gets shorter', () => {
    const { container, rerender } = renderHeatmap();
    const tabStops = () =>
        [...container.querySelectorAll('[tabindex="0"]')].map((element) =>
            element.getAttribute('aria-label'),
        );
    const cell = screen.getByRole('gridcell', { name: 'Legal, 03, 0 served' });
    cell.focus();
    cell.blur();

    rerender(heatmap(3));
    expect(tabStops()).toEqual(['Legal, 06, 0 served']);
    expect(document.activeElement).toBe(document.body);
    rerender(heatmap());
    expect(tabStops()).toEqual(['Legal, 03, 0 served']);
});

it('moves focus with the tab stop when the focused day leaves the period', () => {
    const { rerender } = renderHeatmap();
    screen.getByRole('gridcell', { name: 'Billing, 03, 1 served' }).focus();

    rerender(heatmap(3));
    expect(focusedName()).toBe('Billing, 06, 4 served');
    press('ArrowRight');
    expect(focusedName()).toBe('Billing, 07, 5 served');
});

it('falls back to a stop the row still has when its children or itself disappear', () => {
    const { container, rerender } = renderHeatmap();
    const props = heatmap().props;
    const [billing, legal] = props.rows;
    const tabStops = () => container.querySelectorAll('[tabindex="0"]');
    screen.getByRole('button', { name: 'Details of Billing' }).focus();

    rerender(
        <ActivityHeatmap
            {...props}
            rows={[{ ...billing, children: undefined }, legal]}
        />,
    );
    expect([...tabStops()]).toEqual([
        screen.getByRole('rowheader', { name: 'Billing' }),
    ]);
    expect(document.activeElement).toBe(tabStops()[0]);
    rerender(<ActivityHeatmap {...props} rows={[legal]} />);
    expect([...tabStops()]).toEqual([
        screen.getByRole('rowheader', { name: 'Legal' }),
    ]);
});

it('outlines every cell with a token that has contrast against the card', () => {
    renderHeatmap();

    for (const cell of screen.getAllByRole('gridcell', {
        name: /served|Not measured/,
    })) {
        expect(cell.className).toContain('border-muted-foreground');
    }
});

it('opens a row to its linked children', () => {
    renderHeatmap();
    expect(screen.queryByRole('link', { name: 'Refunds' })).toBeNull();

    const toggle = screen.getByRole('button', { name: 'Details of Billing' });
    fireEvent.click(toggle);

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(
        screen.getByRole('link', { name: 'Refunds' }).getAttribute('href'),
    ).toBe('/items/refunds');
});

it('turns days into weeks when the table is narrow', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(320);
    renderHeatmap();

    expect(
        screen.getByRole('gridcell', { name: 'Billing, 02-08, 215 served' }),
    ).toBeTruthy();
});
