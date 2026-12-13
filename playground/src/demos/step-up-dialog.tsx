import { useState } from 'react';
import { StepUpDialog } from '@/components/step-up-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const demoTransport = {
    methods: async () => ['password_and_totp', 'password'] as const,
    begin: async () => ({ attempt: 'demo' }),
    verify: async () => ({
        method: 'password_and_totp' as const,
        expires_at: Math.floor(Date.now() / 1000) + 300,
    }),
    followProvider: () => undefined,
    problem: () => 'invalid' as const,
};

export default function StepUpDialogDemo() {
    const [isOpen, setIsOpen] = useState(false);
    const [isConfirmed, setIsConfirmed] = useState(false);
    const [draft, setDraft] = useState('Example source');

    return (
        <div className="grid gap-3">
            <Label htmlFor="source-name">Source name</Label>
            <Input
                id="source-name"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
            />
            <Button
                onClick={() => {
                    setIsOpen(true);
                    setIsConfirmed(false);
                }}
            >
                Review trust increase
            </Button>
            {isConfirmed ? <p role="status">Identity confirmed</p> : null}
            <StepUpDialog
                open={isOpen}
                description="Allow this source to provide authoritative instructions."
                transport={demoTransport}
                typedName={draft}
                onCancel={() => setIsOpen(false)}
                onConfirmed={() => {
                    setIsConfirmed(true);
                    setIsOpen(false);
                }}
            />
        </div>
    );
}
