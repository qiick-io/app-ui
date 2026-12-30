import { formatCsvField, formatCsvRecord } from '@/lib/csv-export';

/**
 * Demonstrates RFC 4180 quoting and formula neutralisation for browser CSV.
 */
export default function CsvExportDemo() {
    const sampleCells = ['name', '=1+1', 'Say "hello"'];
    const row = formatCsvRecord(sampleCells);

    return (
        <div className="space-y-3 font-mono text-sm">
            <p>
                formatCsvField(&apos;=SUM(A1)&apos;) →{' '}
                <code>{formatCsvField('=SUM(A1)')}</code>
            </p>
            <p>
                formatCsvRecord →{' '}
                <code className="whitespace-pre-wrap">{row}</code>
            </p>
        </div>
    );
}
