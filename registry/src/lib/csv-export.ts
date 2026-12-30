/**
 * RFC 4180 CSV cells with spreadsheet formula-injection mitigation (fleet rule
 * api-contracts.csv-export). Products stream exports through the PHP template
 * in `standards/php/templates/CsvExportWriter.php`; this mirror covers rare
 * browser-side downloads that must match the same shape.
 */

const formulaPrefixPattern = /^[=+\-@\t\r]/;

/**
 * Format one CSV field: always double-quoted, internal quotes doubled, formula
 * prefixes neutralised with a leading single quote inside the quotes.
 */
export function formatCsvField(value: string): string {
    let normalized = value;

    if (formulaPrefixPattern.test(normalized)) {
        normalized = `'${normalized}`;
    }

    return `"${normalized.replaceAll('"', '""')}"`;
}

/**
 * One CSV record with RFC 4180 comma separation and CRLF line ending.
 *
 * @param cells - Raw string values for each column.
 */
export function formatCsvRecord(cells: readonly string[]): string {
    return `${cells.map((cell) => formatCsvField(cell)).join(',')}\r\n`;
}
