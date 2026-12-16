import { useState } from 'react';
import { ConfirmDestructiveDialog } from '@/components/confirm-destructive-dialog';
import { Button } from '@/components/ui/button';

export default function ConfirmDestructiveDialogDemo() {
    const [isOpen, setIsOpen] = useState(false);
    const [isConfirming, setIsConfirming] = useState(false);
    const [error, setError] = useState<string | null>(null);

    return (
        <>
            <Button
                variant="destructive"
                onClick={() => {
                    setError(null);
                    setIsOpen(true);
                }}
            >
                Delete project
            </Button>
            <ConfirmDestructiveDialog
                open={isOpen}
                onOpenChange={(isNextOpen) => {
                    if (!isNextOpen && isConfirming) {
                        return;
                    }

                    setIsOpen(isNextOpen);

                    if (!isNextOpen) {
                        setError(null);
                    }
                }}
                title="Delete project?"
                description="Every collection and file is deleted. This cannot be undone."
                typedConfirmation="externa"
                confirming={isConfirming}
                error={error}
                onConfirm={() => {
                    setError(null);
                    setIsConfirming(true);
                    window.setTimeout(() => {
                        setIsConfirming(false);
                        setError(
                            'You cannot delete projects that carry roles you cannot grant.',
                        );
                    }, 600);
                }}
            />
        </>
    );
}
