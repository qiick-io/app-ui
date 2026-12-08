import { useState } from 'react';
import { Stepper } from '@/components/stepper';
import type { StepperStep } from '@/components/stepper';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';

const addSourceSteps: StepperStep[] = [
    { id: 'choose', title: 'Choose', description: 'Source type' },
    { id: 'connect', title: 'Connect', description: 'Credentials' },
    { id: 'review', title: 'Review', description: 'Name and sync' },
];

export default function StepperDemo() {
    const [currentStepIndex, setCurrentStepIndex] = useState(1);
    const isLastStep = currentStepIndex === addSourceSteps.length - 1;

    return (
        <div className="flex w-full max-w-xl flex-col gap-8">
            <Stepper
                steps={addSourceSteps}
                currentStepIndex={currentStepIndex}
                onStepSelect={setCurrentStepIndex}
            />
            <Stepper
                size="small"
                aria-label="Add source steps, small"
                steps={addSourceSteps}
                currentStepIndex={currentStepIndex}
                onStepSelect={setCurrentStepIndex}
            />
            <Stepper
                orientation="vertical"
                aria-label="Add source steps, vertical"
                steps={addSourceSteps}
                currentStepIndex={currentStepIndex}
                onStepSelect={setCurrentStepIndex}
            />
            <div className="flex justify-end gap-2">
                <Dialog>
                    <DialogTrigger asChild>
                        <Button variant="outline">Open in a dialog</Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Add source</DialogTitle>
                            <DialogDescription>
                                Enter the location so the app can check access.
                            </DialogDescription>
                            <Stepper
                                className="pt-2"
                                aria-label="Add source steps, dialog"
                                steps={addSourceSteps}
                                currentStepIndex={currentStepIndex}
                                onStepSelect={setCurrentStepIndex}
                            />
                        </DialogHeader>
                    </DialogContent>
                </Dialog>
                <Button
                    variant="outline"
                    disabled={currentStepIndex === 0}
                    onClick={() => setCurrentStepIndex(currentStepIndex - 1)}
                >
                    Back
                </Button>
                <Button
                    disabled={isLastStep}
                    onClick={() => setCurrentStepIndex(currentStepIndex + 1)}
                >
                    Continue
                </Button>
            </div>
        </div>
    );
}
