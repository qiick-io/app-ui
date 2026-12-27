<?php

declare(strict_types=1);

use Qiick\Standards\Conformance\Support\DivergenceGate;

it('rejects an unknown check id', function (): void {
    $gate = new DivergenceGate(
        [
            'C999' => [
                'reason' => 'nope',
                'decision' => 'knowledge/decisions/2026-11-20-core-hardening',
                'review_by' => '2099-01-01',
            ],
        ],
        ['C1', 'C37'],
        new DateTimeImmutable('2026-11-20'),
    );

    expect(fn () => $gate->assertDeclarationsAreValid())
        ->toThrow(RuntimeException::class, 'Unknown conformance check id');
});

it('rejects an expired review_by', function (): void {
    $gate = new DivergenceGate(
        [
            'C1' => [
                'reason' => 'temporary',
                'decision' => 'knowledge/decisions/2026-11-20-core-hardening',
                'review_by' => '2020-01-01',
            ],
        ],
        ['C1', 'C37'],
        new DateTimeImmutable('2026-11-20'),
    );

    expect(fn () => $gate->assertDeclarationsAreValid())
        ->toThrow(RuntimeException::class, 'expired');
});

it('rejects a stale divergence when the check now passes', function (): void {
    $gate = new DivergenceGate(
        [
            'C1' => [
                'reason' => 'temporary',
                'decision' => 'knowledge/decisions/2026-11-20-core-hardening',
                'review_by' => '2099-01-01',
            ],
        ],
        ['C1', 'C37'],
        new DateTimeImmutable('2026-11-20'),
    );

    expect(fn () => $gate->assertNoStaleDeclarations(['C1']))
        ->toThrow(RuntimeException::class, 'stale');
});

it('accepts a valid future divergence', function (): void {
    $gate = new DivergenceGate(
        [
            'C1' => [
                'reason' => 'adoption window',
                'decision' => 'knowledge/decisions/2026-11-20-core-hardening',
                'review_by' => '2099-01-01',
            ],
        ],
        ['C1', 'C37'],
        new DateTimeImmutable('2026-11-20'),
    );

    $gate->assertDeclarationsAreValid();
    $gate->assertNoStaleDeclarations([]);
    expect($gate->isDiverged('C1'))->toBeTrue();
});

/** @param array<string, mixed> $divergences */
function divergenceGateFor(array $divergences, ?string $driver = null): DivergenceGate
{
    $directory = sys_get_temp_dir().'/divergence-gate-'.bin2hex(random_bytes(6));
    mkdir($directory);
    file_put_contents($directory.'/qiick-standards.json', json_encode(['divergences' => $divergences], JSON_THROW_ON_ERROR));

    try {
        return DivergenceGate::fromBasePath($directory, ['C11'], new DateTimeImmutable('2026-12-26'), $driver);
    } finally {
        unlink($directory.'/qiick-standards.json');
        rmdir($directory);
    }
}

it('leaves the divergences of other checks to them', function (): void {
    $divergence = ['reason' => 'Released product', 'decision' => 'knowledge/x', 'review_by' => '2027-03-01'];
    $gate = divergenceGateFor(['fortify-registration' => $divergence, 'C11' => $divergence]);
    $gate->assertDeclarationsAreValid();

    expect($gate->declaredCheckIds())->toBe(['C11']);
    divergenceGateFor(['C999' => $divergence])->assertDeclarationsAreValid();
})->throws(RuntimeException::class, 'Unknown conformance check id "C999"');

it('applies an exception only on the engines it names', function (?string $driver, bool $isDiverged): void {
    $gate = divergenceGateFor(['C11' => [
        'reason' => 'TIMESTAMP on MySQL', 'decision' => 'knowledge/x', 'review_by' => '2027-03-01', 'engines' => ['mysql'],
    ]], $driver);

    expect($gate->isDiverged('C11'))->toBe($isDiverged);
})->with([['mysql', true], ['mariadb', true], ['pgsql', false], ['sqlite', false]]);

it('refuses an unknown engine', function (): void {
    divergenceGateFor(['C11' => ['reason' => 'r', 'decision' => 'd', 'review_by' => '2027-03-01', 'engines' => ['oracle']]]);
})->throws(RuntimeException::class, 'engines must list');

it('refuses a malformed check id instead of ignoring it', function (string $malformedCheckId): void {
    divergenceGateFor([$malformedCheckId => ['reason' => 'r', 'decision' => 'd', 'review_by' => '2027-03-01']]);
})->with(['C-999', 'c11', 'C11a', 'C', ' C11', "\tC11", 'C11 ', "C11\n", "\u{00A0}C11", "C\u{017F}11", "C\u{212A}11", 'Fortify-registration'])->throws(RuntimeException::class, 'is not a valid conformance check id');

it('refuses an engine scope that is not a list of known engines', function (mixed $engines): void {
    divergenceGateFor(['C11' => ['reason' => 'r', 'decision' => 'd', 'review_by' => '2027-03-01', 'engines' => $engines]], 'mysql');
})->with([
    'object' => [['only' => 'mysql']],
    'numeric-key object' => [(object) ['0' => 'mysql']],
    'string' => ['mysql'],
    'nested list' => [[['mysql']]],
])->throws(RuntimeException::class, 'engines must list');

it('refuses an explicit null engine scope', function (?string $driver): void {
    divergenceGateFor(['C11' => ['reason' => 'r', 'decision' => 'd', 'review_by' => '2027-03-01', 'engines' => null]], $driver);
})->with(['mysql', 'pgsql'])->throws(RuntimeException::class, 'engines must list');

it('validates a declaration scoped to another engine on every engine', function (array $divergence, string $message): void {
    expect(fn () => divergenceGateFor($divergence, 'pgsql')->assertDeclarationsAreValid())
        ->toThrow(RuntimeException::class, $message);
})->with([
    'expired' => [['C11' => ['reason' => 'r', 'decision' => 'd', 'review_by' => '2026-01-01', 'engines' => ['mysql']]], 'expired'],
    'unknown' => [['C999' => ['reason' => 'r', 'decision' => 'd', 'review_by' => '2027-03-01', 'engines' => ['mysql']]], 'Unknown conformance check id'],
]);

it('does not call a declaration for another engine stale', function (): void {
    $gate = divergenceGateFor(['C11' => [
        'reason' => 'r', 'decision' => 'd', 'review_by' => '2027-03-01', 'engines' => ['mysql'],
    ]], 'pgsql');

    $gate->assertNoStaleDeclarations(['C11']);

    expect($gate->declaredCheckIds())->toBe([])
        ->and($gate->for('C11'))->toBeNull();
});
