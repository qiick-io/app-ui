import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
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

it('matches the visible label even when the option value is an opaque id', () => {
    render(
        <Combobox
            options={[{ value: '42', label: 'Germany' }]}
            value=""
            onValueChange={vi.fn()}
            aria-label="Country"
        />,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Country' }));
    fireEvent.change(screen.getByPlaceholderText('Search…'), {
        target: { value: 'Germany' },
    });

    expect(screen.getByRole('option', { name: 'Germany' })).toBeTruthy();
});

it('exposes the committed choice with aria-current while the list is open', () => {
    render(
        <Combobox
            options={OPTIONS}
            value="UTC"
            onValueChange={vi.fn()}
            aria-label="Time zone"
        />,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Time zone' }));

    const committed = screen.getByRole('option', { name: 'UTC' });

    expect(committed.getAttribute('aria-current')).toBe('true');
    expect(committed.getAttribute('data-checked')).toBe('true');
    expect(
        screen
            .getByRole('option', { name: 'Europe/Rome' })
            .getAttribute('aria-current'),
    ).toBeNull();
});

it('does not invent an aria-label when a visible FieldLabel owns the name', () => {
    const fieldLabel = i18n.t('picker.placeholder');

    render(
        <>
            <label htmlFor="timezone">{fieldLabel}</label>
            <Combobox
                id="timezone"
                options={OPTIONS}
                value="UTC"
                onValueChange={vi.fn()}
            />
        </>,
    );

    const trigger = screen.getByRole('combobox', { name: fieldLabel });

    expect(trigger.getAttribute('aria-label')).toBeNull();
});

it('names the popup and wires form validation attributes', () => {
    const errorText = i18n.t('picker.noResults');

    render(
        <form aria-label="Profile">
            <Combobox
                options={OPTIONS}
                value="UTC"
                onValueChange={vi.fn()}
                name="timezone"
                required
                aria-invalid
                aria-describedby="timezone-error"
                aria-label="Time zone"
            />
            <span id="timezone-error" role="alert">
                {errorText}
            </span>
        </form>,
    );

    const trigger = screen.getByRole('combobox', { name: 'Time zone' });

    expect(trigger.getAttribute('aria-invalid')).toBe('true');
    expect(trigger.getAttribute('aria-describedby')).toBe('timezone-error');
    expect(trigger.getAttribute('aria-required')).toBe('true');

    fireEvent.click(trigger);

    const popup = document.querySelector(
        '[data-radix-popper-content-wrapper] [aria-label="Time zone"]',
    );

    expect(popup).not.toBeNull();

    const form = screen.getByRole('form', { name: 'Profile' });
    const field = within(form).getByDisplayValue('UTC');

    expect(field.getAttribute('name')).toBe('timezone');
    expect(field.getAttribute('type')).toBe('text');
    expect(field).toHaveProperty('required', true);
});

it('blocks an empty required submit through native constraint validation', () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => {
        event.preventDefault();
    });

    render(
        <form
            aria-label="Country form"
            onSubmit={(event) => {
                onSubmit(event);
            }}
        >
            <Combobox
                options={OPTIONS}
                value=""
                onValueChange={vi.fn()}
                name="country"
                required
                aria-label="Country"
            />
            <button type="submit" aria-label={i18n.t('picker.placeholder')} />
        </form>,
    );

    const form = screen.getByRole('form', { name: 'Country form' });
    const field = within(form).getByDisplayValue('') as HTMLInputElement;

    expect(field.checkValidity()).toBe(false);
    expect(field.validity.valueMissing).toBe(true);

    fireEvent.click(
        screen.getByRole('button', { name: i18n.t('picker.placeholder') }),
    );
    expect(onSubmit).not.toHaveBeenCalled();
});

it('moves invalid-submit focus to the visible Combobox trigger', () => {
    render(
        <form aria-label="Country form">
            <Combobox
                options={OPTIONS}
                value=""
                onValueChange={vi.fn()}
                name="country"
                required
                aria-label="Country"
            />
            <button type="submit" aria-label={i18n.t('picker.placeholder')} />
        </form>,
    );

    const form = screen.getByRole('form', { name: 'Country form' });
    const field = within(form).getByDisplayValue('') as HTMLInputElement;
    const trigger = screen.getByRole('combobox', { name: 'Country' });

    expect(field.getAttribute('tabindex')).toBe('-1');
    expect(field.getAttribute('aria-hidden')).toBe('true');

    fireEvent.invalid(field);

    expect(document.activeElement).toBe(trigger);
});

it('shows pending remote search instead of stale results', () => {
    const onSearchChange = vi.fn();
    const onValueChange = vi.fn();

    const { rerender } = render(
        <Combobox
            options={[{ value: '1', label: 'Acme' }]}
            value=""
            onValueChange={onValueChange}
            aria-label="Projects"
            shouldFilter={false}
            onSearchChange={onSearchChange}
            isLoading={false}
        />,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Projects' }));
    expect(screen.getByRole('option', { name: 'Acme' })).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText('Search…'), {
        target: { value: 'beta' },
    });
    expect(onSearchChange).toHaveBeenCalledWith('beta');

    rerender(
        <Combobox
            options={[{ value: '1', label: 'Acme' }]}
            value=""
            onValueChange={onValueChange}
            aria-label="Projects"
            shouldFilter={false}
            onSearchChange={onSearchChange}
            isLoading
        />,
    );

    expect(screen.getByRole('status')).toHaveProperty(
        'textContent',
        'Loading…',
    );
    expect(screen.queryByRole('option', { name: 'Acme' })).toBeNull();
});

it('reports search changes and a loading empty state for remote lists', () => {
    const onSearchChange = vi.fn();

    const { rerender } = render(
        <Combobox
            options={[]}
            value=""
            onValueChange={vi.fn()}
            aria-label="Projects"
            shouldFilter={false}
            onSearchChange={onSearchChange}
            isLoading
        />,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Projects' }));
    fireEvent.change(screen.getByPlaceholderText('Search…'), {
        target: { value: 'acme' },
    });

    expect(onSearchChange).toHaveBeenCalledWith('acme');
    expect(screen.getByText('Loading…')).toBeTruthy();

    rerender(
        <Combobox
            options={[]}
            value=""
            onValueChange={vi.fn()}
            aria-label="Projects"
            shouldFilter={false}
            onSearchChange={onSearchChange}
            isLoading={false}
        />,
    );

    expect(screen.getByText('No results.')).toBeTruthy();
});
