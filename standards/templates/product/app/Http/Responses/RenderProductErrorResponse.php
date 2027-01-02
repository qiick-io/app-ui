<?php

declare(strict_types=1);

namespace App\Http\Responses;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/**
 * Replace HTML errors with a shared Inertia page and preserve machine responses.
 *
 * An Inertia request gets the page for every error status, because Inertia shows any other
 * response in a modal filled with a raw page. Full page loads get it for the statuses it has copy for.
 */
final class RenderProductErrorResponse
{
    /** Statuses the page has copy for. Another status keeps its HTTP code and shows the nearest copy. */
    private const array PAGE_STATUSES = [403, 404, 500, 503];

    private const int SESSION_EXPIRED = 419;

    /** Shared flash messages the page holds back for the page after the error. */
    private const array HELD_BACK_FLASH = ['success', 'error', 'warning'];

    /** Headers of a 429 or 503 that tell the client when to come back. */
    private const array KEPT_HEADERS = ['Retry-After', 'X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset'];

    public function __invoke(Response $response, Throwable $exception, Request $request): Response
    {
        if ($request->expectsJson() || $request->is('api/*', 'graphql', 'health/*')
            || $response->isRedirection() || $response->headers->has('X-Inertia')) {
            return $response;
        }

        $status = $response->getStatusCode();
        $isInertia = $request->headers->has('X-Inertia');

        if ($status === self::SESSION_EXPIRED && $request->hasSession()) {
            return $this->sessionExpired($request);
        }

        $isPageStatus = in_array($status, self::PAGE_STATUSES, true) || ($isInertia && $status >= 400);
        if (! $isPageStatus || ($status === 500 && config('app.debug'))) {
            return $response;
        }

        try {
            $isSignedIn = $request->hasSession() && $request->user() !== null;

            if ($status === 404 && ! $isSignedIn && Route::has('login')) {
                return to_route('login');
            }

            $rendered = $this->page($request, $status, ['isSignedIn' => $isSignedIn]);
        } catch (Throwable) {
            // The shared props may read the database that just failed. A full page load keeps
            // Laravel's page: the root view could wait on the same database.
            if (! $isInertia) {
                return $response;
            }

            try {
                Inertia::flushShared();
                $rendered = $this->page($request, $status, ['isSignedIn' => false, 'name' => config('app.name')]);
            } catch (Throwable) {
                return $response;
            }
        }

        foreach (self::KEPT_HEADERS as $header) {
            if ($response->headers->has($header)) {
                $rendered->headers->set($header, $response->headers->get($header));
            }
        }

        return $rendered;
    }

    /**
     * The page shows no flash, so a message meant for the next page (such as a new API key) survives
     * the error. Validation errors already went out in the props and age out as usual.
     *
     * @param  array<string, mixed>  $props
     */
    private function page(Request $request, int $status, array $props): Response
    {
        try {
            return Inertia::render('errors/error-page', [
                ...$props,
                ...(Inertia::getShared('flash') !== null ? ['flash' => []] : []),
                'status' => $this->copyStatus($status),
                // A retry repeats the request as a GET, which only a page visit survives.
                'isRetryable' => $request->isMethod('GET') || $request->isMethod('HEAD'),
            ])->toResponse($request)->setStatusCode($status);
        } finally {
            if ($request->hasSession()) {
                $session = $request->session();
                $session->keep(array_values(array_filter(self::HELD_BACK_FLASH, $session->has(...))));
            }
        }
    }

    /** An expired session goes back to the page on this site with a toast, never an error page. */
    private function sessionExpired(Request $request): Response
    {
        $request->session()->flash('warning', __('The session expired. Please try again.'));
        $isGuest = $request->user() === null;
        $fallback = route($isGuest ? 'login' : 'dashboard');
        $previous = url()->previous($fallback);
        $isSameOrigin = parse_url($previous, PHP_URL_SCHEME) === $request->getScheme()
            && parse_url($previous, PHP_URL_HOST) === $request->getHost()
            && (parse_url($previous, PHP_URL_PORT) ?? ($request->isSecure() ? 443 : 80)) === $request->getPort();
        $destination = $isSameOrigin ? $previous : $fallback;

        // A guest goes straight to sign-in: a protected page would redirect again and drop the toast.
        if ($isGuest) {
            if ($destination !== route('login')) {
                redirect()->setIntendedUrl($destination);
            }

            return redirect()->to(route('login'), Response::HTTP_SEE_OTHER);
        }

        return redirect()->to($destination, Response::HTTP_SEE_OTHER);
    }

    /** The status whose copy the page shows: the nearest of the four it has. */
    private function copyStatus(int $status): int
    {
        return match (true) {
            in_array($status, self::PAGE_STATUSES, true) => $status,
            $status === Response::HTTP_TOO_MANY_REQUESTS => 503,
            $status === Response::HTTP_UNAUTHORIZED => 403,
            $status >= 500 => 500,
            default => 404,
        };
    }
}
