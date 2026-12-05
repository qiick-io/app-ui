import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { UnsavedChangesGuard } from '@/components/unsaved-changes-guard';

const INITIAL_NAME = 'Team dashboard';

/** Edit the name and use Cancel to see the dirty-state confirmation. */
export default function UnsavedChangesGuardDemo() {
    const [name, setName] = useState(INITIAL_NAME);

    return (
        <UnsavedChangesGuard
            isDirty={name !== INITIAL_NAME}
            onDiscard={() => setName(INITIAL_NAME)}
        >
            {(confirmLeave) => (
                <Field>
                    <FieldLabel htmlFor="demo-unsaved-name">Name</FieldLabel>
                    <Input
                        id="demo-unsaved-name"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                    />
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                            confirmLeave(() => setName(INITIAL_NAME))
                        }
                    >
                        Cancel
                    </Button>
                </Field>
            )}
        </UnsavedChangesGuard>
    );
}
