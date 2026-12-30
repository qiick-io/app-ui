import { cleanup, render, screen } from '@testing-library/react';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import en from '../../locales/en.json';
import { SettingsFormActions } from './settings-form-actions';

const inertia = vi.hoisted(() => ({
    props: { errors: {} } as {
        settingsRevision?: number;
        errors: Record<string, string>;
    },
    form: undefined as { errors: Record<string, string> } | undefined,
}));

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ props: inertia.props }),
    useFormContext: () => inertia.form,
}));

beforeAll(async () => {
    vi.stubGlobal('matchMedia', () => ({
        matches: true,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
    }));
    await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { translation: en } },
    });
});

afterEach(() => {
    cleanup();
    inertia.props = { errors: {} };
    inertia.form = undefined;
});

it('disables Save for a clean tracked form and keeps legacy forms saveable', () => {
    const { rerender } = render(
        <SettingsFormActions
            processing={false}
            recentlySuccessful={false}
            isDirty={false}
        />,
    );
    const save = screen.getByRole<HTMLButtonElement>('button', {
        name: 'Save',
    });
    expect(save.disabled).toBe(true);

    rerender(
        <SettingsFormActions
            processing={false}
            recentlySuccessful={false}
            isDirty
        />,
    );
    expect(save.disabled).toBe(false);

    rerender(
        <SettingsFormActions processing={false} recentlySuccessful={false} />,
    );
    expect(save.disabled).toBe(false);
});

it('sends the revision the form was opened with until a save succeeds', () => {
    // A new element each time: React skips a rerender of the same one.
    const actions = () => (
        <SettingsFormActions processing={false} recentlySuccessful={false} />
    );
    const sentRevision = () =>
        document.querySelector<HTMLInputElement>(
            'input[name="settings_revision"]',
        )?.value;
    inertia.props = { settingsRevision: 1, errors: {} };
    const { rerender } = render(actions());
    expect(sentRevision()).toBe('1');

    // An invalid save returns the page with the revision of someone else's change.
    inertia.props = { settingsRevision: 2, errors: { app_name: 'Required.' } };
    rerender(actions());
    expect(sentRevision()).toBe('1');

    inertia.props = {
        settingsRevision: 2,
        errors: { settings_revision: 'Reload the page.' },
    };
    rerender(actions());
    expect(sentRevision()).toBe('1');
    expect(screen.getByRole('alert').textContent).toBe('Reload the page.');

    inertia.props = { settingsRevision: 3, errors: {} };
    rerender(actions());
    expect(sentRevision()).toBe('3');
    expect(screen.queryByRole('alert')).toBeNull();
});

it('shows a refused save only in the form it belongs to', () => {
    inertia.props = {
        settingsRevision: 2,
        errors: { settings_revision: 'Reload the page.' },
    };
    inertia.form = { errors: {} };
    render(
        <SettingsFormActions processing={false} recentlySuccessful={false} />,
    );

    expect(screen.queryByRole('alert')).toBeNull();
});

it('sends no revision on a page without one', () => {
    render(
        <SettingsFormActions processing={false} recentlySuccessful={false} />,
    );

    expect(
        document.querySelector('input[name="settings_revision"]'),
    ).toBeNull();
});
