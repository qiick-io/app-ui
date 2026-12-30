import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import {
    applyTextPreferences,
    TextPreferences,
} from '@/components/settings/text-preferences';
import enLocale from '../../../locales/en.json';

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { translation: enLocale } },
    });
});

afterEach(cleanup);

it('labels both choices and lets each setting change independently', () => {
    const onChange = vi.fn();
    const { rerender } = render(
        <TextPreferences
            preferences={{ size: 'default', font: 'default' }}
            onChange={onChange}
        />,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Text size' }));
    fireEvent.click(screen.getByRole('option', { name: 'Larger (125%)' }));
    expect(onChange).toHaveBeenLastCalledWith({
        size: 'larger',
        font: 'default',
    });

    rerender(
        <TextPreferences
            preferences={{ size: 'larger', font: 'default' }}
            onChange={onChange}
        />,
    );
    fireEvent.click(screen.getByRole('combobox', { name: 'Text font' }));
    fireEvent.click(screen.getByRole('option', { name: 'Verdana' }));
    expect(onChange).toHaveBeenLastCalledWith({
        size: 'larger',
        font: 'verdana',
    });
});

it('updates the root and allows the user to restore the default typography', () => {
    const root = document.createElement('div');
    applyTextPreferences({ size: 'larger', font: 'verdana' }, root);
    expect(root.hasAttribute('data-larger-text')).toBe(true);
    expect(root.hasAttribute('data-verdana-font')).toBe(true);

    applyTextPreferences({ size: 'default', font: 'default' }, root);
    expect(root.hasAttribute('data-larger-text')).toBe(false);
    expect(root.hasAttribute('data-verdana-font')).toBe(false);
});
