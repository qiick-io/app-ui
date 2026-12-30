import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createInstance } from 'i18next';
import { useState } from 'react';
import type { ComponentProps } from 'react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { ApiKeyForm } from '@/components/api-keys/api-key-form';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import de from '../../../locales/de.json';
import en from '../../../locales/en.json';

type FormProps = ComponentProps<typeof ApiKeyForm>;
const CREATE_KEY_LABEL = 'Create API key';
const ORGANISATION_LABEL = 'Organisation';

beforeAll(() => {
    Element.prototype.scrollIntoView ??= () => {};
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
});

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-03-07T17:30:45Z'));
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

/** Render a creation flow in the same locale and with the same submit button as a product dialog. */
async function renderForm(
    language: 'en' | 'de',
    options: Partial<FormProps> = {},
    { isInDialog = false }: { isInDialog?: boolean } = {},
) {
    const i18n = createInstance();
    await i18n.init({
        lng: language,
        resources: { en: { translation: en }, de: { translation: de } },
    });
    const onFieldChange = vi.fn();
    const onSubmit = vi.fn();

    /** The caller owns the form state, as an Inertia page would. */
    function ControlledForm() {
        const [values, setValues] = useState(
            options.values ?? {
                name: 'Reports',
                scopes: [],
                expires_at: '',
                ip_allowlist: '',
                rate_limit_per_minute: '',
            },
        );

        const form = (
            <>
                <ApiKeyForm
                    id="create-key"
                    resources={[
                        {
                            resource: 'reports',
                            label: 'Reports',
                            description:
                                'No access hides reports. Read views them. Write creates and updates them.',
                        },
                    ]}
                    onSubmit={onSubmit}
                    {...options}
                    values={values}
                    onFieldChange={(field, value) => {
                        setValues((current) => ({
                            ...current,
                            [field]: value,
                        }));
                        onFieldChange(field, value);
                    }}
                />
                <button type="submit" form="create-key">
                    {CREATE_KEY_LABEL}
                </button>
            </>
        );

        return (
            <I18nextProvider i18n={i18n}>
                {isInDialog ? (
                    <Dialog open>
                        <DialogContent>
                            <DialogTitle>{CREATE_KEY_LABEL}</DialogTitle>
                            <DialogDescription>
                                {CREATE_KEY_LABEL}
                            </DialogDescription>
                            {form}
                        </DialogContent>
                    </Dialog>
                ) : (
                    form
                )}
            </I18nextProvider>
        );
    }

    render(<ControlledForm />);

    return { onFieldChange, onSubmit };
}

it('defaults to 90 days, displaying the elapsed target in the UI locale and chosen zone', async () => {
    const { onFieldChange } = await renderForm('de', {
        expiry: { timeZone: 'Europe/Berlin' },
    });
    const expiry = screen.getByRole<HTMLInputElement>('textbox', {
        name: de.apiKeys.form.expiresAt,
    });

    expect(expiry.value).toBe('05.06.2026 19:30');
    expect(onFieldChange).toHaveBeenLastCalledWith(
        'expires_at',
        '2026-06-05T19:30',
    );

    fireEvent.change(expiry, { target: { value: '31.12.2026 09:30' } });

    expect(onFieldChange).toHaveBeenLastCalledWith(
        'expires_at',
        '2026-12-31T09:30',
    );
    expect(
        screen.queryByRole('combobox', { name: de.apiKeys.form.role }),
    ).toBeNull();
});

it('blocks missing, malformed and over-limit date-only expiry drafts', async () => {
    const { onFieldChange, onSubmit } = await renderForm('en', {
        expiry: { hasTime: false, timeZone: 'UTC' },
        hiddenRestrictions: ['ip_allowlist', 'rate_limit_per_minute'],
    });
    const submit = screen.getByRole('button', { name: CREATE_KEY_LABEL });
    const expiry = screen.getByRole<HTMLInputElement>('textbox', {
        name: 'Expires',
    });

    expect(expiry.value).toBe('06/05/2026');
    fireEvent.change(expiry, { target: { value: '' } });
    expect(expiry.value).toBe('');
    onFieldChange.mockClear();
    fireEvent.click(submit);
    expect(screen.getByRole('alert').textContent).toBe(en.datePicker.required);
    expect(document.activeElement).toBe(expiry);

    for (const invalid of ['04/31/2026', '03/08/2027']) {
        fireEvent.change(expiry, { target: { value: invalid } });
        fireEvent.click(submit);
    }

    expect(onSubmit).not.toHaveBeenCalled();
    expect(onFieldChange).not.toHaveBeenCalled();

    fireEvent.change(expiry, { target: { value: '03/07/2027' } });
    fireEvent.click(submit);
    expect(onFieldChange).toHaveBeenCalledWith('expires_at', '2027-03-07');
    expect(onSubmit).toHaveBeenCalledOnce();

    fireEvent.change(expiry, { target: { value: '03/08/2027' } });
    fireEvent.click(submit);
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onFieldChange).toHaveBeenCalledOnce();
    expect(screen.queryByRole('spinbutton')).toBeNull();
});

it('shows the product slot, grantable role and permissions before expiry', async () => {
    const onRoleChange = vi.fn();
    await renderForm('en', {
        children: (
            <label>
                {ORGANISATION_LABEL}
                <input />
            </label>
        ),
        role: {
            value: '',
            options: [{ value: 'reader', label: 'Reader' }],
            onChange: onRoleChange,
            error: 'Choose a role you can grant.',
        },
    });
    const role = screen.getByRole('combobox', { name: /Role/ });
    const organisation = screen.getByRole('textbox', {
        name: ORGANISATION_LABEL,
    });
    const permissions = screen.getByRole('combobox', { name: 'Reports' });
    const expiry = screen.getByRole('textbox', { name: 'Expires' });

    expect(
        organisation.compareDocumentPosition(role) &
            Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
        role.compareDocumentPosition(permissions) &
            Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
        permissions.compareDocumentPosition(expiry) &
            Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(role.getAttribute('aria-invalid')).toBe('true');
    fireEvent.click(role);
    fireEvent.click(screen.getByRole('option', { name: 'Reader' }));
    expect(onRoleChange).toHaveBeenCalledWith('reader');
});

it('splits the form into titled sections with field help and Set all to', async () => {
    await renderForm('en');

    expect(screen.getByRole('heading', { name: 'Key details' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Permissions' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Expiry' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Restrictions' })).toBeTruthy();
    expect(
        screen.getByRole('button', { name: 'About the key name' }),
    ).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Set all to' })).toBeTruthy();
});

it('starts on Name inside a dialog instead of the first help button', async () => {
    await renderForm('en', {}, { isInDialog: true });

    expect(document.activeElement).toBe(
        screen.getByRole('textbox', { name: 'Name' }),
    );
    expect(
        screen.queryByRole('dialog', { name: 'About the key name' }),
    ).toBeNull();
});

it('leaves page focus alone outside a dialog', async () => {
    await renderForm('en');

    expect(document.activeElement).toBe(document.body);
});

it('opens field help by click and closes it with Escape', async () => {
    await renderForm('en');
    const help = screen.getByRole('button', { name: 'About the key name' });

    help.focus();
    expect(screen.queryByText(en.apiKeys.form.nameDescription)).toBeNull();

    fireEvent.click(help);
    expect(screen.getByText(en.apiKeys.form.nameDescription)).toBeTruthy();

    fireEvent.keyDown(document.activeElement ?? help, { key: 'Escape' });
    expect(screen.queryByText(en.apiKeys.form.nameDescription)).toBeNull();
});

it('rejects a skipped wall time and submits the earlier instant for repeated times', async () => {
    const { onSubmit } = await renderForm('en', {
        expiry: { timeZone: 'Europe/Rome' },
    });
    const expiry = screen.getByRole('textbox', { name: 'Expires' });
    const submit = screen.getByRole('button', { name: CREATE_KEY_LABEL });

    fireEvent.change(expiry, { target: { value: '03/29/2026 02:30' } });
    fireEvent.click(submit);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe(
        en.apiKeys.form.expiryUnavailableTime,
    );
    expect(document.activeElement).toBe(expiry);

    fireEvent.change(expiry, { target: { value: '10/25/2026 02:30' } });
    fireEvent.click(submit);
    expect(onSubmit).toHaveBeenCalledWith(new Date('2026-10-25T00:30:00Z'));
});

it('blocks an empty name and explains the error after submit', async () => {
    const { onSubmit } = await renderForm('en');
    const name = screen.getByRole('textbox', { name: /Name/ });
    const submit = screen.getByRole('button', { name: CREATE_KEY_LABEL });

    fireEvent.change(name, { target: { value: '' } });
    expect(name.getAttribute('aria-invalid')).toBe('false');

    fireEvent.click(submit);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(name);
    expect(name.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('alert').textContent).toBe(
        en.apiKeys.form.nameRequired,
    );

    fireEvent.change(name, { target: { value: 'Reports' } });
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(submit);
    expect(onSubmit).toHaveBeenCalledOnce();
});

it('forwards a Set all to preset through onScopesChange', async () => {
    const onScopesChange = vi.fn();
    await renderForm('en', { onScopesChange });

    fireEvent.click(screen.getByRole('combobox', { name: 'Set all to' }));
    fireEvent.click(screen.getByRole('option', { name: 'Write' }));

    expect(onScopesChange).toHaveBeenCalledWith(['reports:write'], {
        preset: 'write',
    });
});
