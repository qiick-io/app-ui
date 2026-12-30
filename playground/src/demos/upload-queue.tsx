import { useId, useState } from 'react';
import { UploadQueue } from '@/components/admin/files/upload-queue';
import type { UploadQueueEntry } from '@/components/admin/files/upload-queue';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

const initialEntries: UploadQueueEntry[] = [
    {
        id: 'one',
        name: 'Spring photos.webp',
        state: 'uploading',
        percentage: 42,
    },
    {
        id: 'two',
        name: 'Site map.pdf',
        state: 'error',
        message: 'Connection interrupted. Retry to resume.',
        canRetry: true,
    },
    { id: 'three', name: 'Product guide.pdf', state: 'complete' },
];

/** Preview isolated file progress, recovery and cancellation without a network transfer. */
export default function UploadQueueDemo() {
    const inputId = useId();
    const [entries, setEntries] = useState(initialEntries);

    return (
        <div className="space-y-4">
            <Field>
                <FieldLabel htmlFor={inputId}>Choose files</FieldLabel>
                <Input
                    id={inputId}
                    type="file"
                    multiple
                    onChange={(event) => {
                        const selected = Array.from(
                            event.currentTarget.files ?? [],
                            (file) => ({
                                id: crypto.randomUUID(),
                                name: file.name,
                                state: 'queued' as const,
                            }),
                        );
                        setEntries((current) => [...current, ...selected]);
                        event.currentTarget.value = '';
                    }}
                />
            </Field>
            <UploadQueue
                entries={entries}
                onCancel={(id) => {
                    setEntries((current) =>
                        current.filter((entry) => entry.id !== id),
                    );
                    document.getElementById(inputId)?.focus();
                }}
                onRetry={(id) => {
                    setEntries((current) =>
                        current.map((entry) =>
                            entry.id === id
                                ? {
                                      id,
                                      name: entry.name,
                                      state: 'uploading',
                                      percentage: 65,
                                  }
                                : entry,
                        ),
                    );
                    document.getElementById(inputId)?.focus();
                }}
            />
        </div>
    );
}
