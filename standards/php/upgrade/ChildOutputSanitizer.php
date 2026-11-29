<?php

declare(strict_types=1);

namespace App\Services\Upgrade;

/**
 * Line-oriented allowlist for child upgrade output. Only intentional operator / F2 repair
 * lines pass; everything else (including SQLSTATE frames and their continuations) is dropped.
 * No pattern-based "end of diagnostic" heuristic that can reopen on a line starting with "The ".
 *
 * Copy from qiick-io/app-ui `standards/php/upgrade/` with UpgradeCacheWorkflow.
 */
class ChildOutputSanitizer
{
    /**
     * Exact prefixes (after leading whitespace) that may reach deploy logs.
     *
     * @var list<string>
     */
    public const ALLOWED_PREFIXES = [
        'Running ',
        'Fix: ',
        'Automated ',
        'Caching ',
        'The configuration',
        'Could not remove',
        'Could not delete',
        'Failed to rebuild',
        'Configuration cache',
        'Upgrade ',
        'Refusing ',
        'php artisan ',
    ];

    private string $carry = '';

    /**
     * Accept a Process output chunk; return only complete, allowlisted lines.
     */
    public function push(string $chunk): string
    {
        $this->carry .= $chunk;
        $allowed = '';

        while (($newlinePosition = strpos($this->carry, "\n")) !== false) {
            $line = substr($this->carry, 0, $newlinePosition + 1);
            $this->carry = substr($this->carry, $newlinePosition + 1);
            $allowed .= $this->filterLine($line);
        }

        return $allowed;
    }

    /**
     * Flush any trailing partial line at the end of the child process.
     */
    public function finish(): string
    {
        if ($this->carry === '') {
            return '';
        }

        $line = $this->carry;
        $this->carry = '';

        return $this->filterLine($line);
    }

    /**
     * Filter a complete string in one shot (tests).
     */
    public static function filter(string $output): string
    {
        $sanitizer = new self;

        return $sanitizer->push($output).$sanitizer->finish();
    }

    private function filterLine(string $line): string
    {
        return $this->isAllowedLine($line) ? $line : '';
    }

    private function isAllowedLine(string $line): bool
    {
        $trimmed = ltrim($line);

        if ($trimmed === '' || $trimmed === "\n") {
            return false;
        }

        foreach (self::ALLOWED_PREFIXES as $prefix) {
            if (str_starts_with($trimmed, $prefix)) {
                return true;
            }
        }

        return false;
    }
}
