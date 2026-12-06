import { ArrowUpRight } from 'lucide-react';
import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type ExternalLinkProps = Omit<
    AnchorHTMLAttributes<HTMLAnchorElement>,
    'href' | 'target' | 'rel'
> & {
    href: string;
    children: ReactNode;
    /** Extra accessible name when the visible label does not say the link opens elsewhere. */
    opensInNewTabLabel?: string;
};

/**
 * External or docs URL: new tab, `rel="noopener noreferrer"`, and the ArrowUpRight
 * affordance used on empty-state docs links. Pass an accessible name that says the
 * destination opens elsewhere (through children or `opensInNewTabLabel`).
 */
export function ExternalLink({
    href,
    children,
    className,
    opensInNewTabLabel,
    ...anchorProps
}: ExternalLinkProps) {
    const accessibleName =
        opensInNewTabLabel ??
        (typeof children === 'string'
            ? `${children} (opens in a new tab)`
            : undefined);

    return (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
                'inline-flex items-center gap-1 text-muted-foreground underline-offset-4 hover:underline',
                className,
            )}
            aria-label={accessibleName}
            {...anchorProps}
        >
            {children}
            <ArrowUpRight className="size-3.5 shrink-0" aria-hidden />
        </a>
    );
}
