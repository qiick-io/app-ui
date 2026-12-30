import { useState } from 'react';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useSlugAutofill } from '@/hooks/use-slug-autofill';

/** Demonstrates the editable slug suggestion in a create form. */
export default function UseSlugAutofillDemo() {
    const [slug, setSlug] = useState('');
    const { suggestSlug, setHasEditedSlug } = useSlugAutofill();

    return (
        <FieldGroup className="max-w-sm">
            <Field>
                <FieldLabel htmlFor="slug-autofill-name">Name</FieldLabel>
                <Input
                    id="slug-autofill-name"
                    name="name"
                    onChange={(event) => {
                        const suggestion = suggestSlug(event.target.value);

                        if (suggestion !== undefined) {
                            setSlug(suggestion);
                        }
                    }}
                />
            </Field>
            <Field>
                <FieldLabel htmlFor="slug-autofill-slug">Slug</FieldLabel>
                <Input
                    id="slug-autofill-slug"
                    name="slug"
                    value={slug}
                    onChange={(event) => {
                        setHasEditedSlug(true);
                        setSlug(event.target.value);
                    }}
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                />
            </Field>
        </FieldGroup>
    );
}
