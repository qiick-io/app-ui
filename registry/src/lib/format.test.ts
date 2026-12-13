import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    appLocale,
    formatBytes,
    formatDateTime,
    formatMoney,
    formatNumber,
    formatRelativeTime,
    initialsFromName,
    speechRecognitionLang,
    toDatetimeLocalValue,
} from '@/lib/format';

describe('fleet display formatting', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('uses the requested fleet language with an English fallback', () => {
        expect(appLocale('de-CH', [])).toBe('de');
        expect(appLocale('fr', [])).toBe('en');
    });

    it('refines the fleet language with the browser region of the same language', () => {
        expect(appLocale('en', ['en-GB', 'it-IT'])).toBe('en-GB');
        expect(appLocale('it', ['en-GB', 'it-CH'])).toBe('it-CH');
        expect(appLocale('de', ['en-GB', 'it-IT'])).toBe('de');
        expect(appLocale('fr', ['fr-FR', 'en-AU'])).toBe('en-AU');
        expect(formatNumber(1234.5, {}, 'de-DE')).toBe('1.234,5');
        expect(formatBytes(1024)).toBe('1.0 KB');
        expect(formatBytes(null)).toBe('—');
    });

    it('asks speech recognition for the regional tag, or the default region of the language', () => {
        vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['it-CH']);

        expect(speechRecognitionLang('it')).toBe('it-CH');
        expect(speechRecognitionLang('de')).toBe('de-DE');
        expect(speechRecognitionLang('en')).toBe('en-US');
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

    it('applies account date and hour preferences without changing explicit date-only displays', () => {
        const instant = '2026-03-29T22:05:00Z';
        const preferences = { dateStyle: 'long', hourCycle: 'h23' } as const;
        vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-GB']);

        const formatted = formatDateTime(
            instant,
            undefined,
            'en',
            'Europe/Berlin',
            preferences,
        );
        expect(formatted).toContain('30 March 2026');
        expect(formatted).toContain('00:05:00');
        expect(
            formatDateTime(
                instant,
                { day: 'numeric' },
                'en',
                'Europe/Berlin',
                preferences,
            ),
        ).toBe('30');
        expect(formatDateTime(instant, undefined, 'en', 'Unknown/Zone')).toBe(
            formatDateTime(instant, undefined, 'en'),
        );
    });

    it('formats relative time numerically and validates money strings', () => {
        const noon = Date.parse('2026-12-06T12:00:00Z');
        const lateEvening = Date.parse('2026-12-06T23:40:00Z');

        expect(formatRelativeTime('2026-12-06T11:57:00Z', 'en', noon)).toBe(
            '3 minutes ago',
        );
        expect(
            formatRelativeTime('2026-12-06T00:01:00Z', 'en', lateEvening),
        ).toBe('1 day ago');
        expect(formatRelativeTime('invalid', 'en', noon)).toBe('');
        expect(formatMoney('12.50', 'EUR', 'en')).toMatch(/12[,.]50/);
        expect(formatMoney('12.50', 'EUR', 'en')).toContain('€');
        expect(formatMoney('12.50xyz', 'EUR', 'en')).toBe('');
        expect(formatMoney('99999999999999.99', 'USD', 'en')).toBe(
            '$99,999,999,999,999.99',
        );
        expect(formatMoney('9007199254740993.01', 'USD', 'en')).toBe(
            '$9,007,199,254,740,993.01',
        );
        expect(formatMoney('12.999', 'USD', 'en')).toBe(
            formatMoney(12.999, 'USD', 'en'),
        );
        expect(formatMoney('12.999', 'USD', 'en')).toBe('$13.00');
        expect(formatMoney('12.9', 'JPY', 'en')).toBe(
            formatMoney(12.9, 'JPY', 'en'),
        );
        expect(formatMoney('12.9', 'JPY', 'en')).toMatch(/13/);
        expect(formatMoney('bad', 'EUR', 'en')).toBe('');
    });
});
