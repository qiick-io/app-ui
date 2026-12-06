import { useState } from 'react';
import { Combobox } from '@/components/admin/combobox';

const TIME_ZONES = [
    { value: 'Europe/Rome', label: 'Europe/Rome' },
    { value: 'UTC', label: 'UTC' },
    { value: 'America/New_York', label: 'America/New_York' },
    { value: 'Asia/Tokyo', label: 'Asia/Tokyo' },
    { value: 'Australia/Sydney', label: 'Australia/Sydney' },
];

/**
 * Searchable Combobox for long option lists (playground catalogue).
 */
export default function ComboboxDemo() {
    const [timeZone, setTimeZone] = useState('Europe/Rome');

    return (
        <Combobox
            options={TIME_ZONES}
            value={timeZone}
            onValueChange={setTimeZone}
            aria-label="Time zone"
            className="max-w-sm"
        />
    );
}
