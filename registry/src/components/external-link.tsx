import { ArrowUpRight } from 'lucide-react';
import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

type ExternalLinkProps = Omit<
    AnchorHTMLAttributes<HTMLAnchorElement>,
    'href' | 'target' | 'rel'
> & {
    href: string;
    children: ReactNode;
    /**
     * Visible destination name when `children` are not a plain string. Combined
     * with the localized “opens in a new tab” notice for the accessible name.
     */
    opensInNewTabLabel?: string;
};

/**
 * Append the new-tab notice when the base label does not already include it.
 */
export function withOpensInNewTabNotice(
    baseLabel: string,
    notice: string,
): string {
    const trimmedBase = baseLabel.trim();
    const trimmedNotice = notice.trim();

    if (
        trimmedBase.toLowerCase().includes(trimmedNotice.toLowerCase()) ||
        trimmedBase.toLowerCase().includes('opens in a new tab')
    ) {
        return trimmedBase;
    }

    return `${trimmedBase} (${trimmedNotice})`;
}

/**
 * External or docs URL: new tab, `rel="noopener noreferrer"`, the ArrowUpRight
 * affordance, and a localized accessible name that always discloses the new tab
 * (string children, React-node children, or a caller `aria-label`).
 */
export function ExternalLink({
    href,
    children,
    className,
    opensInNewTabLabel,
    ...anchorProps
}: ExternalLinkProps) {
    const { t } = useTranslation();
    const notice = t('a11y.opensInNewTab');
    const { 'aria-label': callerAriaLabel, ...restAnchorProps } = anchorProps;

    const baseLabel =
        opensInNewTabLabel ??
        (typeof callerAriaLabel === 'string' ? callerAriaLabel : undefined) ??
        (typeof children === 'string' ? children : undefined);

    const accessibleName =
        baseLabel !== undefined
            ? withOpensInNewTabNotice(baseLabel, notice)
            : undefined;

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
            {...restAnchorProps}
        >
            {children}
            {accessibleName === undefined ? (
                <span className="sr-only"> ({notice})</span>
            ) : null}
            <ArrowUpRight className="size-3.5 shrink-0" aria-hidden />
        </a>
    );
}
