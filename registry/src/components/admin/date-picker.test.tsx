import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import i18n from 'i18next';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { DatePicker } from '@/components/admin/date-picker';
import { DateRangePicker } from '@/components/admin/date-range-picker';
import { TimePicker } from '@/components/admin/time-picker';
import de from '../../../locales/de.json';
import en from '../../../locales/en.json';
import itLocale from '../../../locales/it.json';

type PickerFormProps = Partial<ComponentProps<typeof DatePicker>>;

/** Exercise both the controlled value and the plain form payload. */
function PickerForm({
    value: initialValue = null,
    onChange,
    ...props
}: PickerFormProps) {
    const [value, setValue] = useState(initialValue);

    return (
        <form aria-label="Example">
            <DatePicker
                label="Expiry"
                name="expiry"
                {...props}
                value={value}
                onChange={(next) => {
                    setValue(next);
                    onChange?.(next);
                }}
            />
        </form>
    );
}

function submittedValue(): FormDataEntryValue | null {
    const form = screen.getByRole<HTMLFormElement>('form', { name: 'Example' });

    return new FormData(form).get('expiry');
}

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: 'en',
        fallbackLng: 'en',
        resources: {
            en: { translation: en },
            de: { translation: de },
            it: { translation: itLocale },
        },
        interpolation: { escapeValue: false },
    });
});

afterEach(async () => {
    cleanup();
    vi.useRealTimers();
    await i18n.changeLanguage('en');
});

/** Use the same time-draft contract as a controlled product form. */
function TimePickerForm() {
    const [value, setValue] = useState('08:30');

    return (
        <form aria-label="Schedule">
            <TimePicker
                label="Start time"
                value={value}
                onChange={setValue}
                name="start"
                required
            />
        </form>
    );
}

it('validates a labelled time field before submitting a minute-precision value', () => {
    render(<TimePickerForm />);

    const field = screen.getByRole<HTMLInputElement>('textbox', {
        name: /Start time/,
    });
    const form = screen.getByRole<HTMLFormElement>('form', {
        name: 'Schedule',
    });
    expect(field.type).toBe('text');
    expect(new FormData(form).get('start')).toBe('08:30');

    fireEvent.change(field, { target: { value: '24:00' } });
    fireEvent.blur(field);
    expect(form.checkValidity()).toBe(false);
    expect(screen.getByRole('alert').textContent).toContain(
        'valid 24-hour time',
    );

    fireEvent.change(field, { target: { value: '23:59' } });
    expect(form.checkValidity()).toBe(true);
    expect(new FormData(form).get('start')).toBe('23:59');
    expect(screen.queryByRole('alert')).toBeNull();
});

it('applies a range only with valid times and retains its default end time', () => {
    const onChange = vi.fn();
    render(
        <DateRangePicker
            aria-label="Date range"
            clearLabel="Clear"
            placeholder="Select dates"
            value={{ from: '2026-11-24T08:30', to: '2026-11-25T18:00' }}
            onChange={onChange}
            withTime
        />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Date range/ }));

    const start = screen.getByRole('textbox', { name: 'Start time' });
    const end = screen.getByRole('textbox', { name: 'End time' });
    const apply = screen.getByRole<HTMLButtonElement>('button', {
        name: 'Apply',
    });

    fireEvent.change(start, { target: { value: '12:60' } });
    expect(apply.disabled).toBe(true);
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.change(start, { target: { value: '12:59' } });
    fireEvent.change(end, { target: { value: '' } });
    expect(apply.disabled).toBe(false);
    fireEvent.click(apply);
    expect(onChange).toHaveBeenCalledWith({
        from: '2026-11-24T12:59',
        to: '2026-11-25T23:59',
    });
});

it('commits real four-digit Gregorian dates and clears to null', () => {
    const onChange = vi.fn();
    render(<PickerForm value="2024-02-29" onChange={onChange} />);
    const input = screen.getByRole<HTMLInputElement>('textbox', {
        name: 'Expiry',
    });
    const form = screen.getByRole<HTMLFormElement>('form');

    expect(input.value).toBe('02/29/2024');
    expect(submittedValue()).toBe('2024-02-29');

    for (const invalid of [
        '02/29/2023',
        '04/31/2026',
        '01/01/100000',
        '01/01/0000',
    ]) {
        fireEvent.change(input, { target: { value: invalid } });
        act(() => {
            expect(form.checkValidity()).toBe(false);
        });
        expect(screen.getByRole('alert').textContent).toContain(
            'four-digit year',
        );
        expect(onChange).not.toHaveBeenCalled();
        expect(submittedValue()).toBe('2024-02-29');
    }

    fireEvent.change(input, { target: { value: '01/02/0001' } });
    expect(submittedValue()).toBe('0001-01-02');
    expect(form.checkValidity()).toBe(true);

    fireEvent.change(input, { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(submittedValue()).toBe('');
});

it('keeps typed wall time and enforces both inclusive minute bounds', () => {
    render(
        <PickerForm
            hasTime
            value="2026-03-08T09:30"
            timeZone="America/New_York"
            min="2026-03-08T08:30"
            max="2026-03-09T17:00"
        />,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox', {
        name: 'Expiry',
    });

    expect(input.value).toBe('03/08/2026 09:30');
    expect(screen.getByText(/America\/New_York/)).toBeTruthy();

    fireEvent.change(input, { target: { value: '03/08/2026 08:29' } });
    fireEvent.blur(input);
    expect(screen.getByRole('alert').textContent).toContain('on or after');

    fireEvent.change(input, { target: { value: '3/8/2026  8:30' } });
    expect(submittedValue()).toBe('2026-03-08T08:30');
    expect(input.value).toBe('03/08/2026 08:30');
    expect(screen.queryByRole('alert')).toBeNull();

    fireEvent.change(input, { target: { value: '03/09/2026 17:01' } });
    fireEvent.blur(input);
    expect(screen.getByRole('alert').textContent).toContain('on or before');

    fireEvent.change(input, { target: { value: '03/09/2026 17:00' } });
    expect(submittedValue()).toBe('2026-03-09T17:00');

    fireEvent.change(input, { target: { value: '03/09/2026 24:00' } });
    expect(input.checkValidity()).toBe(false);
});

it.each([
    [
        'it',
        '24/11/2026',
        'Scegli la data per Expiry',
        'lunedì',
        'Vai al mese successivo',
    ],
    [
        'de',
        '24.11.2026',
        'Datum für Expiry auswählen',
        'Montag',
        'Zum nächsten Monat',
    ],
])(
    'formats and labels the calendar in %s with Monday first',
    async (language, date, trigger, weekday, next) => {
        await i18n.changeLanguage(language);
        render(<PickerForm value="2026-11-24" />);

        expect(
            screen.getByRole<HTMLInputElement>('textbox', { name: 'Expiry' })
                .value,
        ).toBe(date);
        fireEvent.click(screen.getByRole('button', { name: trigger }));
        const dialog = screen.getByRole('dialog', { name: trigger });

        expect(
            within(dialog)
                .getAllByRole('columnheader', { hidden: true })[0]
                .getAttribute('aria-label'),
        ).toBe(weekday);
        expect(within(dialog).getByRole('button', { name: next })).toBeTruthy();
    },
);

it('follows the browser region of the app language for the value and its example', async () => {
    await i18n.changeLanguage('en');
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-GB', 'it']);
    render(
        <PickerForm hasTime value="2026-03-12T13:54" timeZone="Europe/Rome" />,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox', {
        name: 'Expiry',
    });

    expect(input.value).toBe('12/03/2026 13:54');
    expect(input.placeholder).toBe('24/11/2026 14:30');
    expect(
        screen.getByText('Format: 24/11/2026 14:30 (Europe/Rome).'),
    ).toBeTruthy();
    vi.restoreAllMocks();
});

it('uses the selected zone for today and the chosen day, with focus restored', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-27T01:00:00Z'));
    render(
        <PickerForm
            hasTime
            timeZone="America/New_York"
            min="2026-11-26T10:00"
            max="2026-11-27T17:00"
        />,
    );
    const trigger = screen.getByRole('button', {
        name: 'Choose date for Expiry',
    });
    trigger.focus();
    fireEvent.click(trigger);
    const today = screen.getByRole('button', {
        name: 'Today, Thursday, November 26, 2026',
    });

    await waitFor(() => expect(document.activeElement).toBe(today));
    fireEvent.keyDown(today, { key: 'ArrowRight' });
    await waitFor(() =>
        expect(document.activeElement).toBe(
            screen.getByRole('button', { name: 'Friday, November 27, 2026' }),
        ),
    );
    fireEvent.keyDown(document.activeElement ?? trigger, { key: 'ArrowLeft' });
    await waitFor(() => expect(document.activeElement).toBe(today));
    expect(
        screen.getByRole<HTMLButtonElement>('button', {
            name: 'Wednesday, November 25, 2026',
        }).disabled,
    ).toBe(true);
    fireEvent.click(today);
    expect(submittedValue()).toBe('2026-11-26T10:00');
    expect(screen.getByRole('status').textContent).toContain(
        '11/26/2026 10:00',
    );
    await waitFor(() => expect(document.activeElement).toBe(trigger));

    fireEvent.click(trigger);
    fireEvent.keyDown(document.activeElement ?? trigger, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(trigger));

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(submittedValue()).toBe('');
    expect(screen.getByRole('status').textContent).toContain(
        'Expiry: no value',
    );
});

it('keeps six calendar week rows for a five-week month', async () => {
    render(<PickerForm value="2027-03-16" />);

    fireEvent.click(
        screen.getByRole('button', { name: 'Choose date for Expiry' }),
    );

    const dialog = await screen.findByRole('dialog');
    // Day buttons live in week rows; the weekday header row has none.
    const calendarRows = within(dialog)
        .getAllByRole('row')
        .filter((row) => row.querySelectorAll('button').length > 0);

    expect(calendarRows).toHaveLength(6);
    expect(dialog.className).toContain('overflow-y-auto');
    expect(dialog.getAttribute('data-side')).toBeTruthy();
});

it('names the range dialog and clears placement lock after Apply and reopen', async () => {
    function RangeForm() {
        const [value, setValue] = useState({
            from: '2026-01-10T00:00',
            to: '2026-01-12T23:59',
        });

        return (
            <DateRangePicker
                value={value}
                onChange={setValue}
                placeholder="Pick a range"
                clearLabel="Clear range"
                aria-label="Activity range"
                withTime
                dataTest="activity-range"
            />
        );
    }

    render(<RangeForm />);

    fireEvent.click(
        screen.getByRole('button', {
            name: /Activity range/,
        }),
    );

    const dialog = await screen.findByRole('dialog', {
        name: 'Activity range',
    });

    expect(dialog.getAttribute('data-side')).toBeTruthy();
    expect(dialog.className).toContain('overflow-y-auto');
    expect(dialog.className).toContain(
        'max-h-[min(100dvh-1rem,var(--radix-popper-available-height,100dvh))]',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(
        screen.getByRole('button', {
            name: /Activity range/,
        }),
    );

    const reopened = await screen.findByRole('dialog', {
        name: 'Activity range',
    });

    // A fresh open must not keep a previous locked side attribute forced before place.
    expect(reopened.getAttribute('data-side')).toBeTruthy();
});

it('preserves a non-canonical stored value until it is corrected', () => {
    const stored = '2026-11-24T00:00:00.000000Z';
    render(<PickerForm value={stored} />);
    const input = screen.getByRole<HTMLInputElement>('textbox', {
        name: 'Expiry',
    });

    expect(input.value).toBe(stored);
    expect(input.validity.valid).toBe(false);
    expect(submittedValue()).toBe(stored);

    fireEvent.change(input, { target: { value: '11/24/2026' } });
    expect(input.validity.valid).toBe(true);
    expect(submittedValue()).toBe('2026-11-24');
});

it.each([
    [{ timeZone: 'Europe/Unknown' }, 'The time zone is invalid.'],
    [{ min: '2026-11-26' }, 'The available dates are configured incorrectly.'],
    [
        { min: '2026-11-26T12:00', max: '2026-11-26T10:00' },
        'The available dates are configured incorrectly.',
    ],
])('fails closed for invalid picker configuration %j', (props, message) => {
    render(<PickerForm hasTime value="2026-11-26T11:00" {...props} />);

    expect(
        screen.getByRole<HTMLButtonElement>('button', {
            name: 'Choose date for Expiry',
        }).disabled,
    ).toBe(true);
    expect(screen.getByRole('alert').textContent).toBe(message);
    expect(submittedValue()).toBe('2026-11-26T11:00');
});
