/**
 * Method choice for the shared step-up dialog. Ranks the strongest eligible
 * method as the primary action, or lists equal methods as rows.
 */

import {
    Fingerprint,
    KeyRound,
    LifeBuoy,
    Shield,
    Smartphone,
} from 'lucide-react';
import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import {
    methodActionLabels,
    methodAlternativeLabels,
    methodDescriptions,
    methodLabels,
    recommendedStepUpMethod,
} from '@/components/step-up-dialog-support';
import type { StepUpMethod } from '@/components/step-up-dialog-support';
import { Button } from '@/components/ui/button';

const methodIcons = {
    passkey: Fingerprint,
    totp: Smartphone,
    password: KeyRound,
    password_and_totp: Shield,
    identity_provider: Shield,
    recovery_code: LifeBuoy,
} as const;

function MethodIcon({ method }: { method: StepUpMethod }) {
    const Icon = methodIcons[method];

    return <Icon aria-hidden="true" />;
}

/**
 * Chooser shown when the server offers more than one method. A unique
 * strongest method is the full-width primary; otherwise every method is a row.
 */
export function StepUpMethodChooser({
    methods,
    firstMethod,
    onChoose,
}: {
    methods: readonly StepUpMethod[];
    firstMethod: RefObject<HTMLButtonElement | null>;
    onChoose: (method: StepUpMethod) => void;
}) {
    const { t } = useTranslation();
    const recommended = recommendedStepUpMethod(methods);

    if (recommended === undefined) {
        return (
            <ul className="grid gap-2">
                {methods.map((method, index) => (
                    <li key={method}>
                        <Button
                            type="button"
                            variant="outline"
                            className="h-auto min-h-control w-full items-start justify-start gap-3 px-3 py-2 text-left whitespace-normal"
                            ref={index === 0 ? firstMethod : undefined}
                            onClick={() => onChoose(method)}
                        >
                            <MethodIcon method={method} />
                            <span className="grid min-w-0 gap-0.5">
                                <span>{t(methodLabels[method])}</span>
                                <span className="font-normal text-muted-foreground">
                                    {t(methodDescriptions[method])}
                                </span>
                            </span>
                        </Button>
                    </li>
                ))}
            </ul>
        );
    }

    const alternativeMethods = methods.filter(
        (method) => method !== recommended,
    );

    return (
        <div className="grid gap-3">
            <Button
                type="button"
                className="w-full"
                ref={firstMethod}
                onClick={() => onChoose(recommended)}
            >
                <MethodIcon method={recommended} />
                {t(methodActionLabels[recommended])}
            </Button>
            <div className="grid gap-1">
                {alternativeMethods.map((method) => (
                    <Button
                        key={method}
                        type="button"
                        variant="ghost"
                        className="w-full"
                        onClick={() => onChoose(method)}
                    >
                        <MethodIcon method={method} />
                        {t(methodAlternativeLabels[method])}
                    </Button>
                ))}
            </div>
        </div>
    );
}
