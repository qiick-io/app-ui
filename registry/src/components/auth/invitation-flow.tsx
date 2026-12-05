import { Form, Link } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

type InvitationFlowProps =
    | { state: 'unavailable' }
    | { state: 'sign-in'; signInHref: string; email: string }
    | { state: 'accept'; acceptHref: string; organisationName: string }
    | {
          state: 'credentials';
          passwordHref: string;
          passkeyHref: string;
          email: string;
      };

/** Renders server-authorized acceptance and credential enrollment in the product auth layout. */
export function InvitationFlow(invitation: InvitationFlowProps) {
    const { t } = useTranslation();

    return (
        <div className="space-y-4">
            <h1 className="text-center text-xl font-semibold">
                {t('invitationFlow.title')}
            </h1>
            {invitation.state === 'unavailable' && (
                <p className="text-center text-muted-foreground">
                    {t('invitationFlow.unavailable')}
                </p>
            )}
            {invitation.state === 'sign-in' && (
                <div className="space-y-4 text-center">
                    <p className="text-muted-foreground">
                        {t('invitationFlow.signInAs', {
                            email: invitation.email,
                        })}
                    </p>
                    <Button asChild>
                        <Link href={invitation.signInHref}>
                            {t('invitationFlow.signIn')}
                        </Link>
                    </Button>
                </div>
            )}
            {invitation.state === 'accept' && (
                <Form
                    action={invitation.acceptHref}
                    method="post"
                    noValidate
                    className="space-y-4 text-center"
                >
                    {({ processing, errors }) => (
                        <>
                            <p>
                                {t('invitationFlow.join', {
                                    name: invitation.organisationName,
                                })}
                            </p>
                            {errors.invitation && (
                                <FieldError>{errors.invitation}</FieldError>
                            )}
                            <Button type="submit" disabled={processing}>
                                {t('invitationFlow.accept')}
                            </Button>
                        </>
                    )}
                </Form>
            )}
            {invitation.state === 'credentials' && (
                <>
                    <Form
                        action={invitation.passwordHref}
                        method="post"
                        noValidate
                        className="space-y-4"
                    >
                        {({ processing, errors }) => (
                            <>
                                <Input
                                    name="email"
                                    type="email"
                                    autoComplete="username"
                                    value={invitation.email}
                                    readOnly
                                    aria-label={t('invitationFlow.email')}
                                />
                                <Field>
                                    <FieldLabel htmlFor="invitation-password">
                                        {t('invitationFlow.password')}
                                    </FieldLabel>
                                    <Input
                                        id="invitation-password"
                                        name="password"
                                        type="password"
                                        autoComplete="new-password"
                                        required
                                        aria-invalid={Boolean(errors.password)}
                                        aria-describedby={
                                            errors.password
                                                ? 'invitation-password-error'
                                                : undefined
                                        }
                                    />
                                    {errors.password && (
                                        <FieldError id="invitation-password-error">
                                            {errors.password}
                                        </FieldError>
                                    )}
                                </Field>
                                <Field>
                                    <FieldLabel htmlFor="invitation-password-confirmation">
                                        {t('invitationFlow.confirmPassword')}
                                    </FieldLabel>
                                    <Input
                                        id="invitation-password-confirmation"
                                        name="password_confirmation"
                                        type="password"
                                        autoComplete="new-password"
                                        required
                                    />
                                </Field>
                                <Button type="submit" disabled={processing}>
                                    {t('invitationFlow.setPassword')}
                                </Button>
                            </>
                        )}
                    </Form>
                    <Button asChild variant="outline">
                        <Link href={invitation.passkeyHref}>
                            {t('invitationFlow.setPasskey')}
                        </Link>
                    </Button>
                </>
            )}
        </div>
    );
}
