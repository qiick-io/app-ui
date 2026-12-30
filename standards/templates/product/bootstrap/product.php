<?php

declare(strict_types=1);

use App\Http\Controllers\SetupController;
use Illuminate\Support\Facades\Route;

return static function (): void {
    require base_path('routes/health.php');

    Route::middleware('web')->group(function (): void {
        Route::get('/setup', [SetupController::class, 'show'])->name('setup.show');
        Route::post('/setup', [SetupController::class, 'store'])->middleware(['guest', 'throttle:6,1'])->name('setup.store');

        // A missing browser route still needs its session for the guest or signed-in error page.
        Route::fallback(static fn () => abort(404))
            ->where('fallbackPlaceholder', '(?!(?:api|graphql|health)(?:/|$)).*');
    });
};
