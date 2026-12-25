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
