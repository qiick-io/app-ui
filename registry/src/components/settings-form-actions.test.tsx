import { cleanup, render, screen } from '@testing-library/react';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import en from '../../locales/en.json';
import { SettingsFormActions } from './settings-form-actions';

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

afterEach(cleanup);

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
