<?php

declare(strict_types=1);

use Qiick\Standards\Conformance\Support\ConformanceCheckNotApplicableException;
use Qiick\Standards\Conformance\Support\ConformanceHooks;
use Qiick\Standards\Conformance\Support\ConformanceRunner;
use Qiick\Standards\Conformance\Support\FormatContract;
use Qiick\Standards\Conformance\Support\SchemaInspector;

/**
 * RED / GREEN proofs of the wire-format checks C80–C83 (F53), and the shared
 * fixtures held against their own predicates, so a fixture that the predicate
 * disagrees with can never ship to the products.
 */

/**
 * Run one format check with the given scalars and hooks instead of the harness files.
 *
 * @param array<string, mixed> $config
 * @param array<string, callable> $callables
 */
function runFormatCheck(string $checkId, array $config, array $callables): void
{
    /** @var list<array{id: string, tag: string, description: string, decision: string}> $catalog */
    $catalog = require dirname(__DIR__, 2).'/conformance/catalog.php';
    $checksById = array_column($catalog, null, 'id');

    (new ConformanceRunner(dirname(__DIR__), new ConformanceHooks($config, $callables), new SchemaInspector()))
        ->run($checksById[$checkId]);
}

describe('shared fixtures', function (): void {
    it('agree with their predicate', function (string $predicate, array $validValues, array $invalidValues): void {
        foreach ($validValues as $validValue) {
            expect(FormatContract::$predicate($validValue))->toBeTrue("{$predicate} refused valid ".json_encode($validValue));
        }

        foreach ($invalidValues as $invalidValue) {
            expect(FormatContract::$predicate($invalidValue))->toBeFalse("{$predicate} accepted invalid ".json_encode($invalidValue));
        }
    })->with([
        'RFC 3339' => ['isRfc3339UtcInstant', FormatContract::VALID_INSTANTS, FormatContract::INVALID_INSTANTS],
        'BCP 47' => ['isBcp47LanguageTag', FormatContract::VALID_LANGUAGE_TAGS, FormatContract::INVALID_LANGUAGE_TAGS],
        'IANA' => ['isIanaTimeZone', FormatContract::VALID_TIME_ZONES, FormatContract::INVALID_TIME_ZONES],
        'E.164' => ['isE164PhoneNumber', FormatContract::VALID_PHONE_NUMBERS, FormatContract::INVALID_PHONE_NUMBERS],
    ]);

    it('accepts a backward-compatible zone alias only when asked to', function (): void {
        expect(FormatContract::isIanaTimeZone('US/Eastern'))->toBeFalse()
            ->and(FormatContract::isIanaTimeZone('US/Eastern', isBackwardCompatibleAllowed: true))->toBeTrue();
    });
});

describe('C80 RFC 3339 instants in API output', function (): void {
    it('passes on UTC instants and leaves date-only and null fields alone', function (): void {
        runFormatCheck('C80', [], ['apiTimestampPayloads' => static fn (): array => [[
            'data' => [['created_at' => '2026-12-12T09:30:00.000000Z', 'deleted_at' => null, 'birthday' => '1990-01-31']],
            'meta' => ['generated_at' => '2026-12-12T09:30:00+00:00'],
        ]]]);

        expect(true)->toBeTrue();
    });

    it('goes red', function (array $payload, string $expectedError): void {
        expect(fn () => runFormatCheck('C80', [], ['apiTimestampPayloads' => static fn (): array => [$payload]]))
            ->toThrow(RuntimeException::class, $expectedError);
    })->with([
        'database format' => [['updated_at' => '2026-12-12 09:30:00'], '$.0.updated_at'],
        'no offset' => [['created_at' => '2026-12-12T09:30:00'], '$.0.created_at'],
        'local offset' => [['created_at' => '2026-12-12T10:30:00+01:00'], '$.0.created_at'],
        'unknown offset' => [['created_at' => '2026-12-12T09:30:00-00:00'], '$.0.created_at'],
        'epoch under an instant key' => [['expires_at' => 1765531800], '$.0.expires_at'],
        'date and time under another key' => [['data' => ['last_seen' => '2026-12-12 09:30:00']], '$.0.data.last_seen'],
        'no instant to check' => [['name' => 'x'], 'returned no instant'],
    ]);

    it('goes red without the hook or with nothing to check', function (array $callables, string $expectedError): void {
        expect(fn () => runFormatCheck('C80', [], $callables))->toThrow(RuntimeException::class, $expectedError);
    })->with([
        'missing hook' => [[], 'Conformance hook "apiTimestampPayloads" is required'],
        'empty list' => [['apiTimestampPayloads' => static fn (): array => []], 'non-empty list'],
    ]);
});

describe('C81 BCP 47 language tags', function (): void {
    it('passes on canonical tags', function (): void {
        runFormatCheck('C81', [], ['publicLanguageTags' => static fn (): array => ['en', 'it', 'de', 'pt-BR']]);

        expect(true)->toBeTrue();
    });

    it('goes red', function (array $languageTags, string $expectedError): void {
        expect(fn () => runFormatCheck('C81', [], ['publicLanguageTags' => static fn (): array => $languageTags]))
            ->toThrow(RuntimeException::class, $expectedError);
    })->with([
        'framework underscore' => [['en', 'pt_BR'], 'pt_BR'],
        'lower-case region' => [['en-us'], 'en-us'],
        'empty list' => [[], 'non-empty list'],
    ]);
});

describe('C82 IANA time zones', function (): void {
    it('passes on the Laravel timezone rule', function (): void {
        runFormatCheck('C82', [], ['timeZoneRules' => static fn (): array => ['required', 'string', 'timezone:all']]);

        expect(true)->toBeTrue();
    });

    it('goes red', function (array $rules, string $expectedError): void {
        expect(fn () => runFormatCheck('C82', [], ['timeZoneRules' => static fn (): array => $rules]))
            ->toThrow(RuntimeException::class, $expectedError);
    })->with([
        'any string accepted' => [['required', 'string', 'max:64'], 'accepted invalid: ["Mars\/Olympus_Mons"'],
        'valid zones refused' => [['required', 'in:UTC,Europe/Rome'], 'Refused valid: ["Europe\/Zurich"'],
    ]);
});

describe('C83 E.164 phone numbers', function (): void {
    it('passes on an E.164 rule', function (): void {
        runFormatCheck('C83', ['hasPhoneNumbers' => true], [
            'phoneNumberRules' => static fn (): array => ['required', 'string', 'regex:/^\+[1-9]\d{1,14}$/D'],
        ]);

        expect(true)->toBeTrue();
    });

    it('goes red', function (array $rules, string $expectedError): void {
        expect(fn () => runFormatCheck('C83', ['hasPhoneNumbers' => true], ['phoneNumberRules' => static fn (): array => $rules]))
            ->toThrow(RuntimeException::class, $expectedError);
    })->with([
        'free text accepted' => [['required', 'string', 'max:32'], 'accepted invalid: ["+","14155552671"'],
        'trailing newline accepted' => [['required', 'regex:/^\+[1-9]\d{1,14}$/'], "accepted invalid: [\"+393331234567\\n\"]"],
        'no rules at all' => [[], 'accepted invalid'],
    ]);

    it('is skipped, not passed, for a product without phone numbers', function (): void {
        expect(fn () => runFormatCheck('C83', [], []))->toThrow(ConformanceCheckNotApplicableException::class);
    });
});
