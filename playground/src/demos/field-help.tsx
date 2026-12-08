import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { FieldHelp } from '@/components/ui/field-help';
import { Input } from '@/components/ui/input';
import { TooltipProvider } from '@/components/ui/tooltip';

/**
 * FieldHelp puts long explanations behind a “?” so the form stays scannable
 * (`docs/forms.md`).
 */
export default function FieldHelpDemo() {
    return (
        <TooltipProvider>
            <FieldGroup className="max-w-sm">
                <Field>
                    <div className="flex items-center gap-1">
                        <FieldLabel htmlFor="demo-name">Name</FieldLabel>
                        <FieldHelp label="About the name">
                            Say what uses the key, so it can be found when it
                            has to be rotated or revoked.
                        </FieldHelp>
                    </div>
                    <Input id="demo-name" defaultValue="Reports agent" />
                </Field>
            </FieldGroup>
        </TooltipProvider>
    );
}
