import { Progress } from '@/components/ui/progress';
import { routeProgress } from '@/lib/route-progress';

/** Static preview of the route indicator's brand color. */
export default function RouteProgressDemo() {
    return (
        <Progress
            value={65}
            style={{ color: routeProgress.color }}
            aria-label="Route progress"
        />
    );
}
