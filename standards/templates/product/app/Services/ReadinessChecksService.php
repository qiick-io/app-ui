<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redis;
use Throwable;

/** Probe the dependencies selected for the running app without exposing their configuration. */
final class ReadinessChecksService
{
    /** @return array<string, 'ok'|'fail'> */
    public function run(): array
    {
        $checks = ['database' => 'ok'];

        try {
            // raw-sql: reviewed — constant readiness query, with no request input.
            DB::connection()->select('select 1');
        } catch (Throwable) {
            $checks['database'] = 'fail';
        }

        $redisConnections = array_filter([
            config('cache.default') === 'redis' ? config('cache.stores.redis.connection', 'default') : null,
            config('session.driver') === 'redis' ? config('session.connection') ?? 'default' : null,
            config('queue.default') === 'redis' ? config('queue.connections.redis.connection', 'default') : null,
        ], is_string(...));

        if ($redisConnections !== []) {
            $checks['redis'] = 'ok';

            try {
                foreach (array_unique($redisConnections) as $connection) {
                    $response = Redis::connection($connection)->ping();

                    if ($response === false) {
                        $checks['redis'] = 'fail';
                    }
                }
            } catch (Throwable) {
                $checks['redis'] = 'fail';
            }
        }

        return $checks;
    }
}
