<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Requests\StoreFirstOwnerRequest;
use App\Services\SetupLinkService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Fortify\Features;

/** First-owner setup is available only on an empty, unclaimed instance. */
final class SetupController extends Controller
{
    public function show(SetupLinkService $setupLinks): Response
    {
        if (Features::enabled(Features::registration()) || $setupLinks->isClosed()) {
            return Inertia::render('auth/setup-closed');
        }

        return Inertia::render('auth/setup');
    }

    /** Consume the link and rotate the session on sign-in. */
    public function store(StoreFirstOwnerRequest $request, SetupLinkService $setupLinks): RedirectResponse
    {
        $user = $setupLinks->claim(
            $request->string('setup_token')->toString(),
            $request->string('name')->toString(),
            $request->string('email')->toString(),
            $request->string('password')->toString(),
        );

        if ($user === null) {
            throw ValidationException::withMessages([
                'setup_token' => __('The setup link is invalid or has expired.'),
            ]);
        }

        Auth::login($user);
        $request->session()->regenerate();

        return to_route('dashboard');
    }
}
