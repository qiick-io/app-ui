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
    stream_wrapper_register('csvshortwrite', CsvShortWriteStreamWrapper::class);

    try {
        $stream = fopen('csvshortwrite://3', 'w');
        expect($stream)->toBeResource();

        $writer = new CsvExportWriter($stream);

        expect(fn (): mixed => $writer->writeRecord(['hello']))
            ->toThrow(RuntimeException::class, 'could not write to the output stream');
    } finally {
        stream_wrapper_unregister('csvshortwrite');
    }
});

/**
 * Writes at most the byte budget from the stream path, so fwrite can return
 * fewer bytes than requested without reporting failure at the PHP level.
 */
final class CsvShortWriteStreamWrapper
{
    public $context;

    private int $byteBudget = 0;

    public function stream_open(string $path, string $mode, int $options, ?string &$opened_path): bool
    {
        $this->byteBudget = max(0, (int) basename($path));

        return true;
    }

    public function stream_write(string $data): int
    {
        if ($this->byteBudget <= 0) {
            return 0;
        }

        $writeLength = min(strlen($data), $this->byteBudget);
        $this->byteBudget -= $writeLength;

        return $writeLength;
    }

    public function stream_eof(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function stream_stat(): array
    {
        return [];
    }
}