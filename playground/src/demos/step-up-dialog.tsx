import { useMemo, useState } from 'react';
import { StepUpDialog } from '@/components/step-up-dialog';
import type { StepUpMethod } from '@/components/step-up-dialog-support';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const METHOD_COMBINATIONS: {
    id: string;
    label: string;
    methods: readonly StepUpMethod[];
}[] = [
    {
        id: 'passkey-password',
        label: 'Passkey and password',
        methods: ['passkey', 'password'],
    },
    {
        id: 'passkey-totp-password',
        label: 'Passkey, authenticator and password',
        methods: ['passkey', 'totp', 'password'],
    },
    {
        id: 'password-totp',
        label: 'Password and authenticator',
        methods: ['password_and_totp', 'password'],
    },
    {
        id: 'equal-password-totp-provider',
        label: 'Password with authenticator and provider',
        methods: ['password_and_totp', 'identity_provider'],
    },
    { id: 'passkey', label: 'Passkey only', methods: ['passkey'] },
    { id: 'password', label: 'Password only', methods: ['password'] },
    { id: 'totp', label: 'Authenticator only', methods: ['totp'] },
    {
        id: 'provider',
        label: 'Linked provider only',
        methods: ['identity_provider'],
    },
    { id: 'blocked', label: 'No eligible method', methods: [] },
];

/**
 * Playground demo for the shared step-up dialog, with one opener per
 * server method combination so the method choice can be checked.
 */
export default function StepUpDialogDemo() {
    const [openCombinationId, setOpenCombinationId] = useState<string>();
    const [isConfirmed, setIsConfirmed] = useState(false);
    const [draft, setDraft] = useState('Example source');
    const openCombination = METHOD_COMBINATIONS.find(
        (combination) => combination.id === openCombinationId,
    );
    const demoTransport = useMemo(
        () => ({
            methods: async () => openCombination?.methods ?? [],
            begin: async () => ({
                attempt: 'demo',
                redirect: 'https://idp.example.test/authorize',
            }),
            verify: async () => ({
                method: 'password' as const,
                expires_at: Math.floor(Date.now() / 1000) + 300,
            }),
            followProvider: () => undefined,
            problem: () => 'invalid' as const,
        }),
        [openCombination],
    );

    return (
        <div className="grid gap-3">
            <Label htmlFor="source-name">Source name</Label>
            <Input
                id="source-name"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
            />
            <div className="flex flex-wrap gap-2">
                {METHOD_COMBINATIONS.map((combination) => (
                    <Button
                        key={combination.id}
                        variant="outline"
                        onClick={() => {
                            setOpenCombinationId(combination.id);
                            setIsConfirmed(false);
                        }}
                    >
                        {combination.label}
                    </Button>
                ))}
            </div>
            {isConfirmed ? <p role="status">Identity confirmed</p> : null}
            <StepUpDialog
                open={openCombination !== undefined}
                description="Allow this source to provide authoritative instructions."
                transport={demoTransport}
                recoveryHref="#/step-up-dialog"
                onCancel={() => setOpenCombinationId(undefined)}
                onConfirmed={() => {
                    setIsConfirmed(true);
                    setOpenCombinationId(undefined);
                }}
            />
        </div>
    );
}
