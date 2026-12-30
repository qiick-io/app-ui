import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { useReturnFocus } from '@/hooks/use-return-focus';

/** Shows focus returning to the button that opened a controlled dialog. */
export default function UseReturnFocusDemo() {
    const [isOpen, setIsOpen] = useState(false);
    const { onOpenAutoFocus, onCloseAutoFocus } = useReturnFocus();

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <Button
                onClick={(event) => {
                    event.currentTarget.focus();
                    setIsOpen(true);
                }}
            >
                Open dialog
            </Button>
            <DialogContent
                onOpenAutoFocus={onOpenAutoFocus}
                onCloseAutoFocus={onCloseAutoFocus}
            >
                <DialogHeader>
                    <DialogTitle>Controlled dialog</DialogTitle>
                    <DialogDescription>
                        Close the dialog to return focus to the button.
                    </DialogDescription>
                </DialogHeader>
            </DialogContent>
        </Dialog>
    );
}
