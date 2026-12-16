import { describe, expect, it } from 'vitest';
import {
    FIELD_KEY_PATTERN,
    SLUG_PATTERN,
    slugify,
    slugifyInput,
} from '@/lib/slugify';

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

    it('maps FileGrant to filegrant for create-form autofill', () => {
        expect(slugify('FileGrant')).toBe('filegrant');
    });

    it('maps @ to at like Laravel Str::slug', () => {
        expect(slugify('user@example.com')).toBe('useratexample-com');
    });

    it('transliterates accents', () => {
        expect(slugify('Ünïcödé façade')).toBe('unicode-facade');
    });
});

describe('slugifyInput', () => {
    it('keeps a trailing hyphen while typing a separator', () => {
        expect(slugifyInput('my-field-')).toBe('my-field-');
        expect(slugifyInput('my-field')).toBe('my-field');
    });
});

describe('FIELD_KEY_PATTERN', () => {
    it('accepts hyphen and underscore keys after slugify', () => {
        expect(FIELD_KEY_PATTERN.test(slugify('My Field'))).toBe(true);
        expect(FIELD_KEY_PATTERN.test('legacy_key')).toBe(true);
    });
});
