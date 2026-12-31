# Keep sidebar counters centred and visible across page changes

Centre a sidebar count badge vertically on its label. Keep its last value while the page changes, instead of hiding it and counting again.

While a deferred authorisation count is still unknown, show `@qiick/count-badge-skeleton` (same outer dimensions as the real badge, muted pulse with `motion-reduce:animate-none`, no misleading zero). When the deferred prop is rescued after a failure, drop the placeholder and hide the badge until a real count arrives.
