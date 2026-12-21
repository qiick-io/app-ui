import { InstanceHealthCard } from '@/components/instance-health-card';
import type { InstanceHealthSnapshot } from '@/components/instance-health-card';
import { PageLayout } from '@/components/layout/page-layout';
import { DemoShell } from './demo-shell';

const NOW = Date.now();

const OK: InstanceHealthSnapshot = {
    status: 'ok',
    queue: { status: 'ok', pending: 1, failed: 0 },
    scheduler: {
        status: 'ok',
        lastRunAt: new Date(NOW - 60_000).toISOString(),
        isLate: false,
        isReadable: true,
    },
    database: { status: 'ok', isReachable: true },
    cache: { status: 'ok', isReachable: true },
    disk: { status: 'ok', freeBytes: 48 * 1024 ** 3, usedPercent: 32 },
    version: '1.2.0',
    buildId: '9f3c1ab',
    excubiaUrl: 'https://excubia.example.test',
};

const WARNING: InstanceHealthSnapshot = {
    ...OK,
    status: 'warning',
    queue: { status: 'warning', pending: 18, failed: 3 },
    scheduler: {
        status: 'warning',
        lastRunAt: new Date(NOW - 8 * 60_000).toISOString(),
        isLate: true,
        isReadable: true,
    },
    disk: { status: 'warning', freeBytes: 4 * 1024 ** 3, usedPercent: 92 },
    excubiaUrl: null,
};

const FAILING: InstanceHealthSnapshot = {
    ...OK,
    status: 'failing',
    queue: { status: 'failing', pending: null, failed: null },
    scheduler: {
        status: 'failing',
        lastRunAt: null,
        isLate: true,
        isReadable: false,
    },
    database: { status: 'failing', isReachable: false },
    cache: { status: 'failing', isReachable: null },
    disk: { status: 'failing', freeBytes: null, usedPercent: null },
    excubiaUrl: null,
};

/**
 * `#/instance-health`: the admin card in ok, warning and failing, plus the
 * unreadable snapshot that must not break the dashboard. Light and dark come
 * from the hash (`/dark`); 390 px is the phone check.
 */
export function InstanceHealthScreen() {
    return (
        <DemoShell
            active="dashboard"
            breadcrumbs={[
                { title: 'Instance health', href: '#/instance-health' },
            ]}
        >
            <PageLayout scrollContent>
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                    <InstanceHealthCard
                        className="xl:col-span-12"
                        health={OK}
                    />
                    <InstanceHealthCard
                        className="xl:col-span-12"
                        health={WARNING}
                    />
                    <InstanceHealthCard
                        className="xl:col-span-12"
                        health={FAILING}
                    />
                    <InstanceHealthCard
                        className="xl:col-span-12"
                        health={null}
                    />
                </div>
            </PageLayout>
        </DemoShell>
    );
}
