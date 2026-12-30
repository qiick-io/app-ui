import { useState } from 'react';
import {
    Field,
    FieldDescription,
    FieldGroup,
    FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { slugify, slugifyInput } from '@/lib/slugify';

/**
 * Shows Laravel-matching slugify and the trailing-hyphen typing helper.
 */
export default function SlugifyDemo() {
    const [rawValue, setRawValue] = useState('FileGrant');
    const [typingValue, setTypingValue] = useState('my-field-');

    return (
        <FieldGroup className="max-w-sm gap-6">
            <Field>
                <FieldLabel htmlFor="slugify-raw">Name</FieldLabel>
                <Input
                    id="slugify-raw"
                    value={rawValue}
                    onChange={(event) => setRawValue(event.target.value)}
                />
                <FieldDescription>
                    slugify → <code>{slugify(rawValue) || '∅'}</code>
                </FieldDescription>
            </Field>
            <Field>
                <FieldLabel htmlFor="slugify-input">While typing</FieldLabel>
                <Input
                    id="slugify-input"
                    value={typingValue}
                    onChange={(event) =>
                        setTypingValue(slugifyInput(event.target.value))
                    }
                    onBlur={() => setTypingValue(slugify(typingValue))}
                    className="font-mono text-sm"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                />
                <FieldDescription>
                    slugifyInput keeps a trailing hyphen until blur.
                </FieldDescription>
            </Field>
        </FieldGroup>
    );
}
