import { useState } from 'react';
import { FormFooterActions } from '@/components/form-footer-actions';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogBody,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    Drawer,
    DrawerBody,
    DrawerContent,
    DrawerDescription,
    DrawerFooter,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
} from '@/components/ui/drawer';
import { Input } from '@/components/ui/input';
import { toast } from '@/lib/toast';

/**
 * Shared footer button rule for drawers and dialogs: auxiliary left,
 * Cancel outline, one primary rightmost; phones stack primary on top.
 * The rename dialog uses a real `<form>` so Enter submits the primary.
 */
export default function FormFooterActionsDemo() {
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [processingSlot, setProcessingSlot] = useState<
        'primary' | 'auxiliary'
    >('primary');
    const [fileName, setFileName] = useState('report.pdf');

    const runPrimary = (): void => {
        setProcessingSlot('primary');
        setIsProcessing(true);
        window.setTimeout(() => {
            setIsProcessing(false);
            setIsDrawerOpen(false);
            setIsDialogOpen(false);
        }, 800);
    };

    const runTest = (): void => {
        setProcessingSlot('auxiliary');
        setIsProcessing(true);
        window.setTimeout(() => {
            setIsProcessing(false);
            toast.success('Connection works for demo.host');
        }, 800);
    };

    return (
        <div className="flex flex-wrap gap-3">
            <Drawer
                direction="right"
                open={isDrawerOpen}
                onOpenChange={setIsDrawerOpen}
            >
                <DrawerTrigger asChild>
                    <Button variant="outline">Drawer footer</Button>
                </DrawerTrigger>
                <DrawerContent>
                    <DrawerHeader>
                        <DrawerTitle>Create API key</DrawerTitle>
                        <DrawerDescription>
                            Primary rightmost; Cancel beside it; Test on the
                            left.
                        </DrawerDescription>
                    </DrawerHeader>
                    <DrawerBody className="text-sm text-muted-foreground">
                        Long form body scrolls under the sticky footer actions.
                    </DrawerBody>
                    <DrawerFooter>
                        <FormFooterActions
                            primaryLabel="Create API key"
                            onCancel={() => setIsDrawerOpen(false)}
                            onPrimaryClick={runPrimary}
                            primaryType="button"
                            isProcessing={isProcessing}
                            processingSlot={processingSlot}
                            auxiliaryAction={{
                                label: 'Test connection',
                                onClick: runTest,
                            }}
                            destructiveAction={{
                                label: 'Delete draft',
                                confirmTitle: 'Delete this draft?',
                                confirmDescription:
                                    'The draft is removed. This cannot be undone.',
                                onClick: () => {
                                    setIsDrawerOpen(false);
                                    toast.success('Draft deleted');
                                },
                            }}
                        />
                    </DrawerFooter>
                </DrawerContent>
            </Drawer>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                    <Button variant="outline">Dialog footer</Button>
                </DialogTrigger>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Rename file</DialogTitle>
                        <DialogDescription>
                            One or two fields: Cancel and a single primary.
                            Enter saves.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogBody>
                        <form
                            id="rename-file-form"
                            onSubmit={(event) => {
                                event.preventDefault();
                                runPrimary();
                            }}
                        >
                            <Input
                                value={fileName}
                                onChange={(event) =>
                                    setFileName(event.target.value)
                                }
                                aria-label="File name"
                                name="fileName"
                            />
                        </form>
                    </DialogBody>
                    <DialogFooter className="border-0 p-0 sm:justify-stretch">
                        <FormFooterActions
                            primaryLabel="Save name"
                            primaryType="submit"
                            primaryForm="rename-file-form"
                            onCancel={() => setIsDialogOpen(false)}
                            isProcessing={isProcessing}
                            processingSlot={processingSlot}
                        />
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
