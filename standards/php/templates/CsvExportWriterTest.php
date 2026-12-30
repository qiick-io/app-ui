<?php

declare(strict_types=1);

use App\Support\Csv\CsvExportWriter;

it('quotes fields and doubles embedded double quotes', function (): void {
    $buffer = fopen('php://memory', 'w+b');
    expect($buffer)->not->toBeFalse();

    $writer = new CsvExportWriter($buffer);
    $writer->writeRecord(['hello', 'say "hi"']);

    rewind($buffer);
    $line = stream_get_contents($buffer);
    fclose($buffer);

    expect($line)->toBe("\"hello\",\"say \"\"hi\"\"\"\r\n");
});

it('prefixes formula injection characters inside quoted fields', function (string $input, string $expectedField): void {
    $buffer = fopen('php://memory', 'w+b');
    expect($buffer)->not->toBeFalse();

    $writer = new CsvExportWriter($buffer);
    $writer->writeRecord([$input]);

    rewind($buffer);
    $line = stream_get_contents($buffer);
    fclose($buffer);

    expect($line)->toBe($expectedField."\r\n");
})->with([
    ['=1+1', "\"'=1+1\""],
    ['+cmd', "\"'+cmd\""],
    ['-100', "\"'-100\""],
    ['@SUM(A1)', "\"'@SUM(A1)\""],
    ["\ttab", "\"'\ttab\""],
]);

it('throws when the output stream cannot be written', function (): void {
    $buffer = fopen('php://memory', 'w+b');
    expect($buffer)->not->toBeFalse();
    fclose($buffer);

    $writer = new CsvExportWriter($buffer);

    expect(fn (): mixed => $writer->writeRecord(['hello']))
        ->toThrow(RuntimeException::class, 'could not write to the output stream');
});