import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
    formatCsvField,
    formatCsvRecord,
} from '../registry/src/lib/csv-export.ts';

test('formatCsvField doubles quotes and neutralises formulas', () => {
    assert.equal(formatCsvField('plain'), '"plain"');
    assert.equal(formatCsvField('say "hi"'), '"say ""hi"""');
    assert.equal(formatCsvField('=1+1'), '"\'=1+1"');
    assert.equal(formatCsvField('+cmd'), '"\'+cmd"');
});

test('formatCsvRecord uses CRLF', () => {
    assert.equal(formatCsvRecord(['a', 'b']), '"a","b"\r\n');
});
