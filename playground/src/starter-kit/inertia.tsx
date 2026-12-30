/**
 * Playground stand-in for `@inertiajs/react` (aliased in vite.config.ts):
 * there is no Inertia server, so pages, links and visits are inert.
 */
import type {
    AnchorHTMLAttributes,
    FormHTMLAttributes,
    ReactNode,
} from 'react';

export function usePage() {
    return {
        url: window.location.hash,
        props: {
            errors: {} as Record<string, string>,
            sidebarOpen: true,
            // The strong policy's text from qiick/laravel-access guidance(), for @qiick/password-input.
            passwordGuidance:
                'Use at least 15 characters, up to 128. A few unrelated words make a strong password; you do not need symbols or numbers.',
            passwordMinLength: 15,
        },
    };
}

/** The preview form shares no state, as for a component outside an Inertia form. */
export function useFormContext() {
    return undefined;
}

/* eslint-disable @typescript-eslint/no-unused-vars -- Inertia-only props are dropped, not passed to the DOM. */
export function Link({
    href,
    children,
    prefetch,
    method,
    as,
    ...props
}: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
    href: string | { url: string };
    prefetch?: boolean;
    method?: string;
    as?: string;
}) {
    return (
        <a
            {...props}
            href={typeof href === 'string' ? href : href.url}
            onClick={(event) => {
                props.onClick?.(event);
                event.preventDefault();
            }}
        >
            {children}
        </a>
    );
}
/* eslint-enable @typescript-eslint/no-unused-vars */

export const router = {
    // Hash navigation has no Inertia events, but the shell still cleans up its subscription.
    on: () => () => undefined,
    visit: (url: string) => console.info('router.visit', url),
    get: (url: string) => console.info('router.get', url),
};

/** Preview form controls without creating a visit from the static playground. */
export function Form({
    children,
    ...props
}: Omit<FormHTMLAttributes<HTMLFormElement>, 'children'> & {
    children: (state: {
        processing: boolean;
        errors: Record<string, string>;
    }) => ReactNode;
}) {
    return (
        <form {...props} onSubmit={(event) => event.preventDefault()}>
            {children({ processing: false, errors: {} })}
        </form>
    );
}
