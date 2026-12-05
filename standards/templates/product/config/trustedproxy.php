<?php

declare(strict_types=1);

return [
    // An empty array keeps Laravel from auto-trusting all peers on managed hosts.
    'proxies' => array_values(array_filter(
        array_map(trim(...), explode(',', (string) env('TRUSTED_PROXIES', ''))),
        static fn (string $address): bool => filter_var($address, FILTER_VALIDATE_IP) !== false,
    )),
];
