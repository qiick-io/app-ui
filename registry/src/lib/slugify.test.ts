import { describe, expect, it } from 'vitest';
import {
    FIELD_KEY_PATTERN,
    fieldKeyFinalize,
    fieldKeyInput,
    SLUG_PATTERN,
    slugify,
    slugifyInput,
} from '@/lib/slugify';

/**
 * Fixtures locked against Laravel 13.x `Str::slug` with voku/portable-ascii 2.x
 * (language `en`, dictionary `@` → `at`). Update both sides together.
 */
const LARAVEL_PARITY: Array<[string, string]> = [
    ['FileGrant', 'filegrant'],
    ['user@example.com', 'user-at-examplecom'],
    ['R&D', 'rd'],
    ['Straße', 'strasse'],
    ['Москва', 'moskva'],
    ['Café', 'cafe'],
    ['hello_world', 'hello-world'],
    ['a--b', 'a-b'],
    ['Ünïcödé façade', 'unicode-facade'],
    ['日本語', ''],
    ['emoji 🎉', 'emoji'],
    ['  spaced   out  ', 'spaced-out'],
];

const SAMPLE_INPUTS = [
    '',
    '-',
    '___',
    'Title',
    'My Field!',
    'title-',
    '-title-',
    'legacy_key',
    'a--b__c',
    'Ünïcödé façade',
    'user@example.com',
    '  spaced   out  ',
    '日本語',
    '123',
    'emoji 🎉 key',
    'FileGrant',
    'R&D',
    'Straße',
    'Москва',
];

/** Deterministic pseudo-random strings over ASCII, accents and symbols. */
function randomInputs(count: number): string[] {
    const alphabet = Array.from('aZ9 -_@!./éÜß🎉\t');
    let seed = 744;
    const next = () => {
        seed = (seed * 1103515245 + 12345) % 2 ** 31;

        return seed;
    };

    return Array.from({ length: count }, () =>
        Array.from(
            { length: next() % 12 },
            () => alphabet[next() % alphabet.length],
        ).join(''),
    );
}

describe('slugify', () => {
    it('always returns an empty string or a valid entity slug', () => {
        for (const input of [...SAMPLE_INPUTS, ...randomInputs(500)]) {
            const slug = slugify(input);

            expect(slug === '' || SLUG_PATTERN.test(slug), input).toBe(true);
        }
    });

    it('matches Laravel Str::slug on the parity fixtures', () => {
        for (const [input, expected] of LARAVEL_PARITY) {
            expect(slugify(input), input).toBe(expected);
        }
    });
});

describe('slugifyInput', () => {
    it('keeps a trailing hyphen while typing a separator', () => {
        expect(slugifyInput('my-field-')).toBe('my-field-');
        expect(slugifyInput('my-field_')).toBe('my-field-');
        expect(slugifyInput('my-field@')).toBe('my-field-at-');
        expect(slugifyInput('my-field')).toBe('my-field');
    });

    it('does not keep a trailing hyphen for punctuation Laravel strips', () => {
        expect(slugifyInput('R&')).toBe('r');
        expect(slugifyInput('R&D')).toBe('rd');
    });
});

describe('fieldKeyInput', () => {
    it('keeps underscores that the server accepts unchanged', () => {
        expect(fieldKeyInput('hero_title')).toBe('hero_title');
        expect(fieldKeyInput('Hero Title')).toBe('hero-title');
    });

    it('keeps a trailing separator while typing', () => {
        expect(fieldKeyInput('hero_')).toBe('hero_');
        expect(fieldKeyInput('hero-')).toBe('hero-');
        expect(fieldKeyInput('hero')).toBe('hero');
    });
});

describe('fieldKeyFinalize', () => {
    it('drops a trailing draft separator without rewriting underscores', () => {
        expect(fieldKeyFinalize('hero_title-')).toBe('hero_title');
        expect(fieldKeyFinalize('hero_title_')).toBe('hero_title');
        expect(fieldKeyFinalize('hero_title')).toBe('hero_title');
    });
});

describe('FIELD_KEY_PATTERN', () => {
    it('accepts hyphen and underscore keys after slugify', () => {
        expect(FIELD_KEY_PATTERN.test(slugify('My Field'))).toBe(true);
        expect(FIELD_KEY_PATTERN.test('legacy_key')).toBe(true);
    });
});
