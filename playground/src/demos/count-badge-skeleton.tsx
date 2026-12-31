import { CountBadgeSkeleton } from '@/components/count-badge-skeleton';

export default function CountBadgeSkeletonDemo() {
    return (
        <div className="flex flex-wrap items-center gap-3">
            <CountBadgeSkeleton variant="secondary" />
            <CountBadgeSkeleton variant="destructive" />
        </div>
    );
}
