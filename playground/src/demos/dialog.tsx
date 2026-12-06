import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogBody,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

/**
 * Short dialog (one or two fields) and a long-body dialog that proves the
 * sticky header / scrolling body / sticky footer layout from docs/forms.md.
 */
export default function DialogDemo() {
    const [isLongOpen, setIsLongOpen] = useState(false);

    return (
        <div className="flex flex-wrap gap-3">
            <Dialog>
                <DialogTrigger asChild>
                    <Button variant="outline">Rename</Button>
                </DialogTrigger>
                <DialogContent layout="sticky">
                    <DialogHeader>
                        <DialogTitle>Rename file</DialogTitle>
                        <DialogDescription>
                            The new name is visible to everyone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogBody>
                        <Input
                            defaultValue="report.pdf"
                            aria-label="File name"
                        />
                    </DialogBody>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline">Cancel</Button>
                        </DialogClose>
                        <Button>Save</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={isLongOpen} onOpenChange={setIsLongOpen}>
                <DialogTrigger asChild>
                    <Button variant="outline">Long content</Button>
                </DialogTrigger>
                <DialogContent layout="sticky">
                    <DialogHeader>
                        <DialogTitle>Review checklist</DialogTitle>
                        <DialogDescription>
                            Header and footer stay put; only this body scrolls.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogBody className="gap-3 text-sm">
                        {Array.from({ length: 24 }, (_, index) => (
                            <p key={index}>
                                Checklist item {index + 1}: confirm the field,
                                the permission and the restriction still match
                                the product rules before you save.
                            </p>
                        ))}
                    </DialogBody>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsLongOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            onClick={() => setIsLongOpen(false)}
                        >
                            Confirm
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
