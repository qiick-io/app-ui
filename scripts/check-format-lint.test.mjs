import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ESLint } from 'eslint';

test('registry lint flags native locale methods across property access forms', async () => {
    const eslint = new ESLint();
    const [result] = await eslint.lintText(
        [
            'export const direct = (value: number) => value.toLocaleString();',
            'export const bracket = (value: Date) => value["toLocaleString"]();',
            'export const dateOnly = (value: Date) => value.toLocaleDateString();',
            'export const timeOnly = (value: Date) => value.toLocaleTimeString();',
            'export const taken = (value: Date) => { const { toLocaleString } = value; return toLocaleString(); };',
            'export const explicit = (value: number) => new Intl.NumberFormat().format(value);',
        ].join('\n'),
        { filePath: 'registry/src/lib/format-fixture.ts' },
    );

    assert.deepEqual(
        result.messages
            .filter(({ ruleId }) => ruleId === 'no-restricted-syntax')
            .map(({ line }) => line),
        [1, 2, 3, 4, 5],
    );
});
