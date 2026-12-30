import { ActivityHeatmap } from '@/components/charts/activity-heatmap';
import type { ActivityHeatmapRow } from '@/components/charts/activity-heatmap';
import { formatShortDate } from '../screens/excubia-data';

const DAY_COUNT = 30;
const DAYS = Array.from({ length: DAY_COUNT }, (_, dayIndex) =>
    new Date(Date.UTC(2026, 10, 15 + dayIndex)).toISOString().slice(0, 10),
);

/** Nothing was measured on the first three days; the rest is a fixed pattern. */
function usage(key: string, label: string, scale: number): ActivityHeatmapRow {
    const values = DAYS.map((_, dayIndex) =>
        dayIndex < 3
            ? null
            : Math.max(0, Math.round(scale * Math.sin(dayIndex * scale) ** 3)),
    );

    return {
        key,
        label,
        values,
        total: values.reduce<number>((sum, value) => sum + (value ?? 0), 0),
    };
}

function area(
    key: string,
    label: string,
    children: ActivityHeatmapRow[],
): ActivityHeatmapRow {
    return {
        key,
        label,
        children,
        values: DAYS.map((_, dayIndex) =>
            children.every((child) => child.values[dayIndex] === null)
                ? null
                : children.reduce(
                      (sum, child) => sum + (child.values[dayIndex] ?? 0),
                      0,
                  ),
        ),
        total: children.reduce((sum, child) => sum + child.total, 0),
    };
}

const ROWS = [
    area('billing', 'Billing', [
        usage('refunds', 'Refund policy', 60),
        usage('invoices', 'Invoice numbering', 9),
    ]),
    area('support', 'Support', [
        usage('tone', 'Tone of voice', 14),
        usage('escalation', 'Escalation path for urgent requests', 3),
    ]),
    area('legal', 'Legal', [usage('retention', 'Data retention', 2)]),
];

/** Areas that open to their items, with three days before measuring started. */
export default function ActivityHeatmapDemo() {
    return (
        <ActivityHeatmap
            title="Served, last 30 days"
            days={DAYS}
            rows={ROWS}
            rowHeader="Area"
            totalHeader="Total"
            formatPeriod={(from, to) =>
                from === to
                    ? formatShortDate(from)
                    : `${formatShortDate(from)} – ${formatShortDate(to)}`
            }
            formatValue={(value) => `${value} served`}
            labels={{
                scale: 'Colour scale',
                notMeasured: 'Not measured',
                hint: 'Point at a cell to read it',
                toggle: (rowLabel) => `Show details of ${rowLabel}`,
            }}
        />
    );
}
