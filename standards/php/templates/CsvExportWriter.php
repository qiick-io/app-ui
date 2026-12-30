<?php

declare(strict_types=1);

namespace App\Support\Csv;

use Stringable;

/**
 * Streams RFC 4180 CSV with formula-injection mitigation (fleet rule
 * api-contracts.csv-export). Copy from qiick-io/app-ui
 * standards/php/templates/CsvExportWriter.php into the product unchanged,
 * except the namespace if your Support folder differs.
 */
final class CsvExportWriter
{
    /** @var resource */
    private $stream;

    public function __construct(
        /** @var resource $stream */
        mixed $stream,
    ) {
        if (! is_resource($stream)) {
            throw new \InvalidArgumentException('CsvExportWriter requires a writable stream resource.');
        }

        $this->stream = $stream;
    }

    /**
     * @param  list<Stringable|string|null>  $cells
     */
    public function writeRecord(array $cells): void
    {
        $encodedCells = [];

        foreach ($cells as $cell) {
            $encodedCells[] = $this->formatField($this->cellToString($cell));
        }

        $line = implode(',', $encodedCells)."\r\n";
        $written = fwrite($this->stream, $line);

        if ($written === false || $written !== strlen($line)) {
            throw new \RuntimeException('CSV export failed: could not write to the output stream.');
        }
    }

    private function cellToString(Stringable|string|null $cell): string
    {
        if ($cell === null) {
            return '';
        }

        if ($cell instanceof Stringable) {
            return (string) $cell;
        }

        return $cell;
    }

    private function formatField(string $value): string
    {
        if ($this->startsWithFormulaCharacter($value)) {
            $value = '\''.$value;
        }

        return '"'.str_replace('"', '""', $value).'"';
    }

    private function startsWithFormulaCharacter(string $value): bool
    {
        if ($value === '') {
            return false;
        }

        $firstCharacter = $value[0];

        return $firstCharacter === '='
            || $firstCharacter === '+'
            || $firstCharacter === '-'
            || $firstCharacter === '@'
            || $firstCharacter === "\t"
            || $firstCharacter === "\r";
    }
}