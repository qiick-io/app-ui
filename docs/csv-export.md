# CSV export

Activity logs and other admin exports stream CSV from Laravel controllers.

**Registry (browser downloads only):** `csv-export` (`formatCsvField`, `formatCsvRecord`).

**Copy into the product:** `standards/php/templates/CsvExportWriter.php` → `app/Support/Csv/CsvExportWriter.php`, and `standards/php/templates/CsvExportWriterTest.php` → `tests/Unit/CsvExportWriterTest.php` (adjust the namespace if the product uses a different folder). The class is the single implementation for every server-side export.

**Reference:** externa-core `app/Http/Controllers/Admin/ActivityLogController.php` (`export`), after it adopts the shared writer.

## Rules

Fleet rule **api-contracts.csv-export**:

- Comma-separated fields, CRLF record endings, every field double-quoted, internal `"` doubled (not PHP's default `fputcsv` backslash escape).
- Untrusted values that start with `=`, `+`, `-`, `@`, tab or carriage return get a `'` prefix **inside** the quoted field so spreadsheet apps treat them as text.
- Stream with `Content-Type: text/csv; charset=UTF-8` and a dated filename; cap row count in the controller and log the export in the activity log.
- **Encoding:** UTF-8 **without** a byte-order mark (BOM). `CsvExportWriter` does not emit `\uFEFF`; do not prepend a BOM in the controller or middleware.
- **Spreadsheet clients:** the format above is validated against current releases of **Microsoft Excel**, **Google Sheets**, **LibreOffice Calc**, and **Apple Numbers**. Open exports in those apps; fixes must stay compatible with all four.

## Controller shape

```php
return response()->stream(function () use ($rows): void {
    $writer = new CsvExportWriter(fopen('php://output', 'w'));
    $writer->writeRecord(['Column one', 'Column two']);
    foreach ($rows as $row) {
        $writer->writeRecord([$row->first, $row->second]);
    }
}, 200, [
    'Content-Type' => 'text/csv; charset=UTF-8',
    'Content-Disposition' => 'attachment; filename="activity-'.now()->toDateString().'.csv"',
]);
```
