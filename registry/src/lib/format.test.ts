import { describe, expect, it } from 'vitest';
import {
    appLocale,
    formatBytes,
    formatDateTime,
    formatNumber,
    initialsFromName,
    toDatetimeLocalValue,
} from '@/lib/format';

describe('fleet display formatting', () => {
    it('uses the requested fleet language with an English fallback', () => {
        expect(appLocale('de-CH')).toBe('de');
        expect(appLocale('fr')).toBe('en');
        expect(formatNumber(1234.5, {}, 'de-DE')).toBe('1.234,5');
        expect(formatBytes(1024)).toBe('1.0 KB');
        expect(formatBytes(null)).toBe('—');
    });

    it('formats instants in the selected time zone and handles unset values', () => {
        expect(
            formatDateTime(
                '2026-01-01T22:00:00Z',
                {
                    timeZone: 'Europe/Berlin',
                    hour: 'numeric',
                    hourCycle: 'h23',
                },
                'de',
            ),
        ).toBe('23 Uhr');
        expect(formatDateTime('invalid', {}, 'en')).toBe('');
        expect(toDatetimeLocalValue('2026-01-01')).toBe('2026-01-01T00:00');
        expect(initialsFromName('Maria Grazia Rossi')).toBe('MR');
    });
});
