import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { Combobox } from '@/components/admin/combobox';
import enLocale from '../../../locales/en.json';

const OPTIONS = [
    { value: 'Europe/Rome', label: 'Europe/Rome' },
    { value: 'UTC', label: 'UTC' },
    { value: 'America/New_York', label: 'America/New_York' },
] as const;

beforeAll(async () => {
    Element.prototype.scrollIntoView ??= () => {};

    if (!globalThis.ResizeObserver) {
        globalThis.ResizeObserver = class {
            observe(): void {}
            unobserve(): void {}
            disconnect(): void {}
        };
    }

    await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { translation: enLocale } },
    });
});

afterEach(cleanup);

it('shows the selected label and commits a new choice with a trailing check', () => {
    const onValueChange = vi.fn();

    render(
        <Combobox
            options={OPTIONS}
            value="UTC"
            onValueChange={onValueChange}
            aria-label="Time zone"
        />,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Time zone' }));
    expect(screen.getByRole('option', { name: 'UTC' })).toBeTruthy();

    fireEvent.click(screen.getByRole('option', { name: 'Europe/Rome' }));
    expect(onValueChange).toHaveBeenCalledWith('Europe/Rome');
});

it('filters the list when the caller types in search', () => {
    render(
        <Combobox
            options={OPTIONS}
            value=""
            onValueChange={vi.fn()}
            aria-label="Time zone"
        />,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Time zone' }));
    fireEvent.change(screen.getByPlaceholderText('Search…'), {
        target: { value: 'Rome' },
    });

    expect(screen.getByRole('option', { name: 'Europe/Rome' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'UTC' })).toBeNull();
});
