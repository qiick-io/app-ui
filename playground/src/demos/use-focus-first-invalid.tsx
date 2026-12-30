import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useFocusFirstInvalid } from '@/hooks/use-focus-first-invalid';

/**
 * Shows scroll-and-focus to the first invalid field after a simulated submit.
 */
export default function UseFocusFirstInvalidDemo() {
    const { t } = useTranslation();
    const [name, setName] = useState('');
    const [branch, setBranch] = useState('');
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [isProcessing, setIsProcessing] = useState(false);

    useFocusFirstInvalid(errors, {
        summary: t('a11y.fixHighlightedFields'),
        isProcessing,
    });

    return (
        <form
            className="mx-auto flex max-w-sm flex-col gap-4"
            noValidate
            onSubmit={(event) => {
                event.preventDefault();
                setIsProcessing(true);
                window.setTimeout(() => {
                    setErrors({
                        branch: 'Choose a branch or tag that exists in this repository.',
                    });
                    setIsProcessing(false);
                }, 50);
            }}
        >
            <p className="text-sm text-muted-foreground">
                Submit with an empty branch to focus the first invalid field.
            </p>
            <Field>
                <FieldLabel htmlFor="demo-name">Name</FieldLabel>
                <Input
                    id="demo-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                />
            </Field>
            <div className="h-48 rounded-md border border-dashed" aria-hidden />
            <Field data-invalid={errors.branch ? true : undefined}>
                <FieldLabel htmlFor="demo-branch">Branch or tag</FieldLabel>
                <Input
                    id="demo-branch"
                    name="branch"
                    value={branch}
                    aria-invalid={Boolean(errors.branch)}
                    aria-describedby={
                        errors.branch ? 'demo-branch-error' : undefined
                    }
                    onChange={(event) => {
                        setBranch(event.target.value);
                        setErrors({});
                    }}
                />
                <FieldError id="demo-branch-error">{errors.branch}</FieldError>
            </Field>
            <Button type="submit">Save</Button>
        </form>
    );
}
