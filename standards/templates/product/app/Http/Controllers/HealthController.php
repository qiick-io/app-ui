<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Services\ReadinessChecksService;
use Illuminate\Http\JsonResponse;

/** Unauthenticated probes for a load balancer or container runtime. */
final class HealthController extends Controller
{
    public function live(): JsonResponse
    {
        return response()->json(['status' => 'ok']);
    }

    public function ready(ReadinessChecksService $readiness): JsonResponse
    {
        $checks = $readiness->run();
        $isReady = ! in_array('fail', $checks, true);

        return response()->json(['status' => $isReady ? 'ok' : 'fail', 'checks' => $checks], $isReady ? 200 : 503);
    }
}
