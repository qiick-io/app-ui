import { useState } from 'react';
import { SettingsFormActions } from '@/components/settings-form-actions';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** A clean settings form becomes saveable when its value changes. */
export default function SettingsFormActionsDemo() {
    const [displayName, setDisplayName] = useState('Demo');
    const [savedDisplayName, setSavedDisplayName] = useState(displayName);
    const [hasSaved, setHasSaved] = useState(false);

    return (
        <form
            className="space-y-4"
            onSubmit={(event) => {
                event.preventDefault();
                setSavedDisplayName(displayName);
                setHasSaved(true);
            }}
        >
            <Label>
                Display name
                <Input
                    value={displayName}
                    onChange={(event) => {
                        setDisplayName(event.target.value);
                        setHasSaved(false);
                    }}
                />
            </Label>
            <SettingsFormActions
                processing={false}
                recentlySuccessful={hasSaved}
                isDirty={displayName !== savedDisplayName}
            />
        </form>
    );
}
