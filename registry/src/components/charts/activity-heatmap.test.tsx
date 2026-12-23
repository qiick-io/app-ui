import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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

function renderHeatmap() {
    render(
        <ActivityHeatmap
            title="Served"
            days={DAYS}
            rows={[
                {
                    key: 'billing',
                    label: 'Billing',
                    values: [null, 0, 1, 2, 3, 4, 5, 200],
                    total: 215,
                    children: [
                        {
                            key: 'refunds',
                            label: 'Refunds',
                            values: [null, 0, 1, 2, 3, 4, 5, 200],
                            total: 215,
                            href: '/items/refunds',
                        },
                    ],
                },
                {
                    key: 'legal',
                    label: 'Legal',
                    values: [null, 0, 0, 0, 0, 0, 0, 1],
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
        />,
    );
}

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

it('moves between cells with the arrow keys from one tab stop and states the current count', () => {
    renderHeatmap();
    const cells = screen
        .getAllByRole('gridcell')
        .filter((cell) => cell.hasAttribute('tabindex'));
    expect(cells.filter((cell) => cell.tabIndex === 0)).toHaveLength(1);

    cells[0]!.focus();
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });

    expect(document.activeElement?.getAttribute('aria-label')).toBe(
        'Legal, 08, 1 served',
    );
    expect(screen.getByText('Legal, 08, 1 served')).toBeTruthy();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement?.getAttribute('aria-label')).toBe(
        'Legal, 08, 1 served',
    );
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
