<?php

declare(strict_types=1);

namespace App\Http\Responses;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/** Replace HTML errors with a shared Inertia page and preserve machine responses. */
final class RenderProductErrorResponse
{
    public function __invoke(Response $response, \Throwable $exception, Request $request): Response
    {
        if ($request->expectsJson() || $request->is('api/*', 'graphql', 'health/*')) {
            return $response;
        }

        $status = $response->getStatusCode();

        if ($status === 419 && $request->hasSession()) {
            return back(303)->with('warning', __('The session expired. Please try again.'));
        }

        if (! in_array($status, [403, 404, 500, 503], true) || ($status === 500 && config('app.debug'))) {
            return $response;
        }

        $isSignedIn = $request->hasSession() && $request->user() !== null;

        if ($status === 404 && ! $isSignedIn && Route::has('login')) {
            return to_route('login');
        }

        $rendered = Inertia::render('errors/error-page', ['status' => $status, 'isSignedIn' => $isSignedIn])
            ->toResponse($request)->setStatusCode($status);

        if ($response->headers->has('Retry-After')) {
            $rendered->headers->set('Retry-After', $response->headers->get('Retry-After'));
        }

        return $rendered;
    }
}
