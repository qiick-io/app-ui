import { Form, Head } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import { store } from '@/routes/setup';

/** The setup credential stays out of URLs sent to the server and is submitted in the POST body. */
export default function Setup() {
    const { t } = useTranslation();
    const [token, setToken] = useState('');

    useEffect(() => {
        const fragment = new URLSearchParams(window.location.hash.slice(1));
        const setupToken = fragment.get('token');

        if (setupToken) {
            setToken(setupToken);
            window.history.replaceState(
                window.history.state,
                '',
                window.location.pathname,
            );
        }
    }, []);

    return (
        <AuthLayout
            title={t('productSetup.title')}
            description={t('productSetup.description')}
        >
            <Head title={t('productSetup.title')} />
            {token ? (
                <Form
                    {...store.form()}
                    className="flex flex-col gap-6"
                    disableWhileProcessing
                >
                    {({ errors, processing }) => (
                        <>
                            <input
                                type="hidden"
                                name="setup_token"
                                value={token}
                            />
                            <div className="grid gap-2">
                                <Label htmlFor="name">
                                    {t('productSetup.name')}
                                </Label>
                                <Input
                                    id="name"
                                    name="name"
                                    autoComplete="name"
                                    required
                                    aria-invalid={Boolean(errors.name)}
                                    aria-describedby="setup-name-error"
                                />
                                <div id="setup-name-error">
                                    <InputError message={errors.name} />
                                </div>
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="email">
                                    {t('productSetup.email')}
                                </Label>
                                <Input
                                    id="email"
                                    name="email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    aria-invalid={Boolean(errors.email)}
                                    aria-describedby="setup-email-error"
                                />
                                <div id="setup-email-error">
                                    <InputError message={errors.email} />
                                </div>
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="password">
                                    {t('productSetup.password')}
                                </Label>
                                <PasswordInput
                                    id="password"
                                    name="password"
                                    autoComplete="new-password"
                                    required
                                    aria-invalid={Boolean(errors.password)}
                                    aria-describedby="setup-password-error"
                                />
                                <div id="setup-password-error">
                                    <InputError message={errors.password} />
                                </div>
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="password_confirmation">
                                    {t('productSetup.confirmPassword')}
                                </Label>
                                <PasswordInput
                                    id="password_confirmation"
                                    name="password_confirmation"
                                    autoComplete="new-password"
                                    required
                                />
                            </div>
                            <InputError
                                message={
                                    errors.setup_token
                                        ? t('productSetup.invalidLink')
                                        : undefined
                                }
                            />
                            <Button type="submit" disabled={processing}>
                                {t('productSetup.submit')}
                            </Button>
                        </>
                    )}
                </Form>
            ) : (
                <p className="text-sm text-muted-foreground">
                    {t('productSetup.linkRequired')}
                </p>
            )}
        </AuthLayout>
    );
}
