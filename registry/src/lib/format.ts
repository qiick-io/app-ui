/**
 * Shared display formatters (locale, dates, numbers, bytes, names and local timestamps).
 */
import i18n from 'i18next';
import { scalarToString } from '@/lib/scalar-to-string';

/**
 * Resolve the active app locale for Intl formatters (falls back to English).
 */
export function appLocale(language = i18n.language): string {
    const baseLanguage =
        (language || 'en').split('-')[0]?.toLowerCase() ?? 'en';

    if (
        baseLanguage === 'it' ||
        baseLanguage === 'de' ||
        baseLanguage === 'en'
    ) {
        return baseLanguage;
    }

    return 'en';
}

/**
 * BCP 47 tag for Web Speech Recognition from the app UI locale.
 */
export function speechRecognitionLang(language = i18n.language): string {
    switch (appLocale(language)) {
        case 'it':
            return 'it-IT';
        case 'de':
            return 'de-DE';
        default:
            return 'en-US';
    }
}

/**
 * Locale-aware date/time formatting using the active i18n language.
 */
export function formatDateTime(
    value: Date | string | number,
    options?: Intl.DateTimeFormatOptions,
    language = i18n.language,
): string {
    const date = value instanceof Date ? value : new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '';
    }

    return date.toLocaleString(appLocale(language), options);
}

/**
 * Locale-aware number formatting using the active i18n language.
 */
export function formatNumber(
    value: number,
    options?: Intl.NumberFormatOptions,
    language = i18n.language,
): string {
    return value.toLocaleString(appLocale(language), options);
}

/**
 * Joins a user's given and family name into a display name.
 *
 * @param firstName - Given name
 * @param lastName - Optional family name
 * @returns Trimmed full name (empty when both parts are blank)
 */
export function formatUserDisplayName(
    firstName: string,
    lastName?: string | null,
): string {
    return [firstName, lastName].filter(Boolean).join(' ').trim();
}

/**
 * Derives avatar initials from a display name: the first letter of the first
 * and last word ("Maria Grazia Rossi" → "MR"), the first two letters of a
 * single word. The app's only initials helper (users, groups, chat faces).
 *
 * @param name - Full display name
 * @returns Uppercase initials, or `'?'` when blank
 */
export function initialsFromName(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);

    if (parts.length === 0) {
        return '?';
    }

    if (parts.length === 1) {
        return parts[0]!.slice(0, 2).toUpperCase();
    }

    return `${parts[0]!.charAt(0)}${parts.at(-1)!.charAt(0)}`.toUpperCase();
}

type DatetimeLocalInput =
    | string
    | number
    | boolean
    | string[]
    | number[]
    | Array<Record<string, unknown>>
    | Record<string, unknown>
    | null
    | undefined;

/**
 * Converts an ISO/date value to the local datetime string used in stored field values.
 *
 * @param value - ISO string, date-only string, or other scalar
 * @param shouldIncludeSeconds - When true, include `:ss` (default false)
 * @returns Local datetime string, or empty when unset/invalid
 */
export function toDatetimeLocalValue(
    value: DatetimeLocalInput,
    shouldIncludeSeconds = false,
): string {
    if (value === null || value === undefined || value === '') {
        return '';
    }

    const stringValue = scalarToString(value);

    if (/^\d{4}-\d{2}-\d{2}T/.test(stringValue)) {
        return shouldIncludeSeconds
            ? stringValue.slice(0, 19)
            : stringValue.slice(0, 16);
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(stringValue)) {
        return `${stringValue}T00:00${shouldIncludeSeconds ? ':00' : ''}`;
    }

    const parsedDate = new Date(stringValue);

    if (Number.isNaN(parsedDate.getTime())) {
        return stringValue;
    }

    const pad = (part: number) => String(part).padStart(2, '0');

    const formatted = `${parsedDate.getFullYear()}-${pad(parsedDate.getMonth() + 1)}-${pad(parsedDate.getDate())}T${pad(parsedDate.getHours())}:${pad(parsedDate.getMinutes())}`;

    return shouldIncludeSeconds
        ? `${formatted}:${pad(parsedDate.getSeconds())}`
        : formatted;
}

/**
 * Formats a byte count using binary units (B through TB).
 *
 * @param bytes - Raw byte count; null/undefined yield `empty`
 * @param empty - Placeholder when bytes are null/undefined (default `'—'`)
 * @returns Human-readable size string
 */
export function formatBytes(
    bytes: number | null | undefined,
    empty = '—',
): string {
    if (bytes === null || bytes === undefined) {
        return empty;
    }

    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let unitIndex = 0;
    let value = bytes;

    while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex += 1;
    }

    const fractionDigits = unitIndex === 0 ? 0 : 1;
    const rounded = formatNumber(value, {
        useGrouping: false,
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
    });

    return `${rounded} ${units[unitIndex]}`;
}

/**
 * Formats a file-manager size; treats `0` and `null` as empty.
 *
 * @param bytes - File size in bytes, or null
 * @returns Human-readable size, or `'—'` when empty
 */
export function formatFileSize(bytes: number | null): string {
    if (bytes === null || bytes === 0) {
        return '—';
    }

    return formatBytes(bytes);
}

/**
 * Relative phrasing for dense feeds (notifications, activity). Pair with an absolute
 * `dateTime` attribute or tooltip from `formatDateTime`. Uses numeric units
 * (`"1 day ago"`, never `"yesterday"`) so calendar words cannot disagree with the
 * user's IANA zone.
 *
 * @param value - Instant as Date, ISO string or epoch milliseconds
 * @param language - Active UI language (defaults to i18n)
 * @param now - Reference instant for tests (defaults to Date.now())
 * @returns Relative string, or empty when the value is invalid
 */
export function formatRelativeTime(
    value: Date | string | number,
    language = i18n.language,
    now: number = Date.now(),
): string {
    const date = value instanceof Date ? value : new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '';
    }

    const seconds = Math.round((date.getTime() - now) / 1000);
    const absoluteSeconds = Math.abs(seconds);
    const formatter = new Intl.RelativeTimeFormat(appLocale(language), {
        numeric: 'always',
    });

    if (absoluteSeconds < 60) {
        return formatter.format(seconds, 'second');
    }

    const minutes = Math.round(seconds / 60);

    if (Math.abs(minutes) < 60) {
        return formatter.format(minutes, 'minute');
    }

    const hours = Math.round(minutes / 60);

    if (Math.abs(hours) < 24) {
        return formatter.format(hours, 'hour');
    }

    const days = Math.round(hours / 24);

    if (Math.abs(days) < 30) {
        return formatter.format(days, 'day');
    }

    const months = Math.round(days / 30);

    if (Math.abs(months) < 12) {
        return formatter.format(months, 'month');
    }

    return formatter.format(Math.round(months / 12), 'year');
}

/** Whole major-unit decimal from the API (`12.50`, `-3`); rejects junk suffixes. */
const MONEY_AMOUNT_PATTERN = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;

/**
 * Parse a money amount without accepting `parseFloat` junk (`12.50xyz`) or values
 * that lose precision beyond `Number.MAX_SAFE_INTEGER`.
 *
 * @param amount - Major units as a decimal string or finite number
 * @returns The numeric amount, or null when invalid / unsafe
 */
export function parseMoneyAmount(amount: string | number): number | null {
    if (typeof amount === 'number') {
        return Number.isFinite(amount) ? amount : null;
    }

    const trimmedAmount = amount.trim();

    if (!MONEY_AMOUNT_PATTERN.test(trimmedAmount)) {
        return null;
    }

    const absoluteWhole = trimmedAmount.replace(/^-/, '').split('.')[0] ?? '';

    if (absoluteWhole.length > 15) {
        return null;
    }

    const numericAmount = Number(trimmedAmount);

    if (!Number.isFinite(numericAmount)) {
        return null;
    }

    if (!trimmedAmount.includes('.') && !Number.isSafeInteger(numericAmount)) {
        return null;
    }

    return numericAmount;
}

/**
 * Money display from a major-unit decimal string or number and an ISO 4217 code.
 * Never hard-code currency symbols in copy; the server supplies the code.
 *
 * @param amount - Major units (for example `"12.50"` or `12.5`)
 * @param currencyCode - ISO 4217 code from the server (`EUR`, `USD`, …)
 * @param language - Active UI language (defaults to i18n)
 * @returns Locale currency string, or empty when the amount is invalid
 */
export function formatMoney(
    amount: string | number,
    currencyCode: string,
    language = i18n.language,
): string {
    const numericAmount = parseMoneyAmount(amount);

    if (numericAmount === null || currencyCode.trim() === '') {
        return '';
    }

    return new Intl.NumberFormat(appLocale(language), {
        style: 'currency',
        currency: currencyCode,
    }).format(numericAmount);
}
