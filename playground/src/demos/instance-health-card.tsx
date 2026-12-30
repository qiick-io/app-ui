import { InstanceHealthCard } from '@/components/instance-health-card';
import type { InstanceHealthSnapshot } from '@/components/instance-health-card';

const HEALTHY: InstanceHealthSnapshot = {
    status: 'ok',
    queue: { status: 'ok', pending: 2, failed: 0 },
    scheduler: {
        status: 'ok',
        lastRunAt: new Date(Date.now() - 90_000).toISOString(),
        isLate: false,
        isReadable: true,
    },
    database: { status: 'ok', isReachable: true },
    cache: { status: 'ok', isReachable: true },
    disk: { status: 'ok', freeBytes: 42 * 1024 ** 3, usedPercent: 38 },
    version: '1.2.0',
    buildId: '9f3c1ab',
    excubiaUrl: 'https://excubia.example.test',
};

/**
 * Admin instance health card (docs/dashboard.md): current queue, scheduler,
 * database, cache, disk, version and the optional Excubia link.
 */
export default function InstanceHealthCardDemo() {
    return <InstanceHealthCard health={HEALTHY} />;
}
