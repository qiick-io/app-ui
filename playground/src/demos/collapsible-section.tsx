import { CollapsibleSection } from '@/components/collapsible-section';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

export default function CollapsibleSectionDemo() {
    return (
        <div className="flex w-80 flex-col gap-4">
            <Field>
                <FieldLabel htmlFor="demo-source-name">Name</FieldLabel>
                <Input id="demo-source-name" defaultValue="Handbook" />
            </Field>
            <CollapsibleSection hint="Visibility, sharing and sync schedule">
                <Field>
                    <FieldLabel htmlFor="demo-source-schedule">
                        Sync schedule
                    </FieldLabel>
                    <Input id="demo-source-schedule" defaultValue="Daily" />
                </Field>
            </CollapsibleSection>
        </div>
    );
}
