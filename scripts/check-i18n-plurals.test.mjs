import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    findPluralViolations,
    pluralCategories,
} from '../standards/scripts/check-i18n-plurals.mjs';

const keysOf = (violations) =>
    violations.map(({ locale, key }) => `${locale}:${key}`);

test('reads the plural categories from CLDR', () => {
    assert.deepEqual(pluralCategories('en').sort(), ['one', 'other']);
    assert.deepEqual(pluralCategories('it').sort(), ['many', 'one', 'other']);
    assert.deepEqual(pluralCategories('pl').sort(), [
        'few',
        'many',
        'one',
        'other',
    ]);
});

test('passes complete plural groups and numbers that are not counts', () => {
    assert.deepEqual(
        findPluralViolations({
            en: {
                files: {
                    count_one: '{{count}} file',
                    count_other: '{{count}} files',
                },
                perPage: '{{size}} per page',
            },
            it: {
                files: {
                    count_zero: 'Nessun file',
                    count_one: '{{count}} file',
                    count_many: '{{count}} di file',
                    count_other: '{{count}} file',
                },
                perPage: '{{size}} per pagina',
            },
        }),
        [],
    );
});

test('fails a counted string without plural keys, also with a format', () => {
    assert.deepEqual(
        keysOf(
            findPluralViolations({
                en: { a: '{{count}} selected', b: '{{ count, number }} rows' },
            }),
        ),
        ['en:a', 'en:b'],
    );
});

test('fails a locale that misses a category its language needs', () => {
    const violations = findPluralViolations({
        en: { rows_one: '{{count}} row', rows_other: '{{count}} rows' },
        it: { rows_one: '{{count}} riga', rows_other: '{{count}} righe' },
        de: { rows_other: '{{count}} Zeilen' },
        pl: { rows_one: '{{count}} wiersz', rows_other: '{{count}} wiersza' },
    });

    assert.deepEqual(keysOf(violations), ['de:rows', 'it:rows', 'pl:rows']);
    assert.match(violations[2].message, /rows_few/);
    assert.match(violations[2].message, /rows_many/);
});

test('fails a locale without the group at all, and ignores words ending in one', () => {
    assert.deepEqual(
        keysOf(
            findPluralViolations({
                en: {
                    step_one: 'Step one',
                    rows_other: '{{count}} rows',
                    rows_one: '{{count}} row',
                },
                de: { step_one: 'Schritt eins' },
            }),
        ),
        ['de:rows'],
    );
});
