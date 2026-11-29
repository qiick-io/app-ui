<?php

declare(strict_types=1);

namespace App\Services\Upgrade;

/**
 * Line-buffered redaction of child upgrade output so wrapped QueryException / SQLSTATE
 * frames cannot leak SQL bindings into deploy logs across Process output chunks.
 *
 * Copy from qiick-io/app-ui `standards/php/upgrade/` with StaleConfigurationCacheRecovery.
 */
class ChildOutputSanitizer
{
    private string $carry = '';

    private bool $isRedactingDiagnostic = false;

    /**
     * Accept a Process output chunk; return only complete, sanitized lines.
     */
    public function push(string $chunk): string
    {
        $this->carry .= $chunk;
        $sanitized = '';

        while (($newlinePosition = strpos($this->carry, "\n")) !== false) {
            $line = substr($this->carry, 0, $newlinePosition + 1);
            $this->carry = substr($this->carry, $newlinePosition + 1);
            $sanitized .= $this->sanitizeLine($line);
        }

        return $sanitized;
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

        return $this->sanitizeLine($line);
    }

    private function sanitizeLine(string $line): string
    {
        if ($this->isRedactingDiagnostic) {
            if ($this->isOperatorOrRepairLine($line) && ! $this->isDiagnosticLine($line)) {
                $this->isRedactingDiagnostic = false;

                return $line;
            }

            return $this->redactedLine($line);
        }

        if ($this->isDiagnosticLine($line)) {
            $this->isRedactingDiagnostic = true;

            return $this->redactedLine($line);
        }

        return $line;
    }

    private function isDiagnosticLine(string $line): bool
    {
        return (bool) preg_match(
            '/SQLSTATE\[|\b(?:PDOException|QueryException)\b|\bSQL\s*:|\bBindings?\s*:|\(Connection:\s*/i',
            $line,
        );
    }

    private function isOperatorOrRepairLine(string $line): bool
    {
        $trimmed = ltrim($line);

        if ($trimmed === '' || $trimmed === "\n") {
            return false;
        }

        return (bool) preg_match(
            '/^(?:Fix:|Running |Automated |The |Could not |Failed |Upgrade |Caching |php artisan)/i',
            $trimmed,
        ) || (bool) preg_match('/php artisan \S+:\S+/', $trimmed);
    }

    private function redactedLine(string $line): string
    {
        return str_ends_with($line, "\n")
            ? "[redacted database diagnostic]\n"
            : '[redacted database diagnostic]';
    }
}
