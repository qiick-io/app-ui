import { PasswordInput } from '@/components/password-input';
import { Field, FieldLabel } from '@/components/ui/field';

/** A new password with its meter and guidance, then its confirmation. */
export default function PasswordInputDemo() {
    return (
        <div className="flex w-80 flex-col gap-4">
            <Field>
                <FieldLabel htmlFor="demo-new-password">Password *</FieldLabel>
                <PasswordInput
                    id="demo-new-password"
                    name="password"
                    isNewPassword
                />
            </Field>
            <Field>
                <FieldLabel htmlFor="demo-password-confirmation">
                    Confirm password *
                </FieldLabel>
                <PasswordInput
                    id="demo-password-confirmation"
                    name="password_confirmation"
                    autoComplete="new-password"
                />
            </Field>
        </div>
    );
}
