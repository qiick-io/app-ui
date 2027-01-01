<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Support\Facades\Log;
use PDOException;
use Throwable;

/** Keeps SQL and bindings out of logs even when a domain error wraps the database failure. */
final class PersonalDataDatabaseErrorService
{
    /** Return false after logging to stop Laravel from also reporting the original exception. */
    public function report(Throwable $exception): ?false
    {
        while (! $exception instanceof PDOException) {
            $exception = $exception->getPrevious();

            if ($exception === null) {
                return null;
            }
        }

        Log::error('Database operation failed.', [
            'exception_class' => $exception::class,
            'exception_code' => $exception->getCode(),
        ]);

        return false;
    }
}
