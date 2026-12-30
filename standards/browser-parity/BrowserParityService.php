<?php

declare(strict_types=1);

namespace Qiick\BrowserParity;

use DateTimeImmutable;
use DateTimeZone;
use Pest\Browser\Playwright\Page;
use PHPUnit\Framework\Assert;
use RuntimeException;
use stdClass;

/** Compares a product's rendered screens with the shared reference contract. */
final class BrowserParityService
{
    public const string FIXTURE_INSTANT = '2026-07-14T12:00:00Z';

    private const float MAXIMUM_ROW_HEIGHT = 41.5;

    private const int JSON_FLAGS = JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE;

    /** @var array<string, stdClass> */
    private array $specifications = [];

    /** @var array<string, stdClass> */
    private array $divergences = [];

    public function __construct(string $productStandardsPath)
    {
        foreach (glob(__DIR__.'/specs/*.json') ?: [] as $specificationPath) {
            $surface = basename($specificationPath, '.json');
            $this->specifications[$surface] = self::readObject($specificationPath);
        }

        $standards = self::readObject($productStandardsPath);
        $paritySettings = $standards->uiParity ?? new stdClass;
        $declarations = $paritySettings->divergences ?? new stdClass;

        if (! $paritySettings instanceof stdClass || ! $declarations instanceof stdClass) {
            throw new RuntimeException('uiParity and uiParity.divergences must be JSON objects.');
        }

        foreach ($declarations as $scenario => $divergence) {
            [$surface, $state] = self::scenarioParts($scenario);

            if (! isset($this->specifications[$surface]->{$state})) {
                throw new RuntimeException("Unknown rendered UI divergence: {$scenario}.");
            }

            $this->validateDivergence($scenario, $divergence);
            $this->divergences[$scenario] = $divergence->changes;
        }
    }

    /** Reload with the fixture clock in place before the UI computes any time-dependent defaults. */
    public static function freezeBrowserClock(Page $page): void
    {
        $script = <<<'JS'
            (() => {
                const RealDate = window.Date;
                const timestamp = RealDate.parse(FIXTURE_INSTANT);
                window.Date = new Proxy(RealDate, {
                    construct: (target, values) => Reflect.construct(target, values.length ? values : [timestamp]),
                    apply: () => new RealDate(timestamp).toString(),
                    get: (target, key) => key === 'now' ? () => timestamp : Reflect.get(target, key),
                });
            })();
            JS;
        $page->context()->addInitScript(str_replace('FIXTURE_INSTANT', json_encode(self::FIXTURE_INSTANT, self::JSON_FLAGS), $script));
        $page->reload();
    }

    /** @return list<string> Drive the Pest dataset from the spec so a new state cannot be omitted. */
    public function scenarios(): array
    {
        $scenarios = [];

        foreach ($this->specifications as $surface => $states) {
            foreach ($states as $state => $description) {
                $scenarios[] = $surface.'/'.$state;
            }
        }

        if ($scenarios === []) {
            throw new RuntimeException('No rendered UI parity scenarios were loaded.');
        }

        return $scenarios;
    }

    /**
     * The product locates the real screen and waits for its state before calling this method.
     * Record mode writes the same redacted DOM output locally for reference review.
     */
    public function assertRendered(
        Page $page,
        string $scenario,
        string $rootSelector = 'main',
        ?string $navigationSelector = null,
    ): void {
        [$surface, $state] = self::scenarioParts($scenario);
        $browserScript = file_get_contents(__DIR__.'/describe-surface.js');

        if ($browserScript === false) {
            throw new RuntimeException('The rendered UI parity DOM extractor is missing.');
        }

        $browserScript = rtrim($browserScript, ";\r\n ");
        $rendered = $page->evaluate(
            "(options) => JSON.stringify(($browserScript)(options))",
            compact('rootSelector', 'navigationSelector') + ['maximumRowHeight' => self::MAXIMUM_ROW_HEIGHT],
        );
        $actual = self::decodeObject($rendered);
        $nativeSelects = array_values(array_filter(
            $actual->fields,
            static fn (stdClass $field): bool => $field->kind === 'native-select',
        ));
        Assert::assertSame([], $nativeSelects, "{$scenario} rendered a native select.");
        $recordDirectory = getenv('QIICK_UI_PARITY_RECORD_DIR');

        if ($recordDirectory !== false) {
            if (getenv('CI') !== false || ! is_dir($recordDirectory) || ! is_writable($recordDirectory)) {
                throw new RuntimeException('Record mode requires a writable local directory outside CI.');
            }

            $recordPath = $recordDirectory.'/'.$surface.'--'.$state.'.json';

            Assert::assertNotFalse(
                file_put_contents($recordPath, json_encode($actual, self::JSON_FLAGS | JSON_PRETTY_PRINT)."\n"),
                "Could not record {$recordPath}.",
            );

            return;
        }

        $expected = $this->specifications[$surface]->{$state} ?? throw new RuntimeException("Unknown rendered UI scenario: {$scenario}.");
        $differences = self::differences($expected, $actual, $this->divergences[$scenario] ?? new stdClass);

        Assert::assertSame([], $differences, "Rendered UI parity failed for {$scenario}:\n".implode("\n", $differences));
    }

    /**
     * Compare by JSON Pointer. A divergence locks both sides of the specific difference,
     * so fixed exceptions and further changes in an excepted field still fail.
     *
     * @return list<string>
     */
    public static function differences(stdClass $expected, stdClass $actual, stdClass $changes): array
    {
        $mismatches = [];
        self::collectDifferences($expected, $actual, '', $mismatches);
        $messages = [];

        foreach ($changes as $pointer => $approvedChange) {
            if (! isset($mismatches[$pointer])) {
                $messages[] = "{$pointer}: declared divergence is no longer present";

                continue;
            }

            $observedChange = $mismatches[$pointer];

            if (self::hasSameValue($approvedChange->expected, $observedChange->expected)
                && self::hasSameValue($approvedChange->actual, $observedChange->actual)) {
                unset($mismatches[$pointer]);
            }
        }

        foreach ($mismatches as $pointer => $change) {
            $messages[] = "{$pointer}: expected ".self::displayValue($change->expected).', rendered '.self::displayValue($change->actual);
        }

        return $messages;
    }

    /** @param array<string, stdClass> $mismatches */
    private static function collectDifferences(mixed $expected, mixed $actual, string $pointer, array &$mismatches): void
    {
        if (self::hasSameValue($expected, $actual)) {
            return;
        }

        // A changed list length shifts indices. Show the complete ordered list in that case.
        if (($expected instanceof stdClass && $actual instanceof stdClass)
            || (is_array($expected) && is_array($actual) && count($expected) === count($actual))) {
            $expectedFields = (array) $expected;
            $actualFields = (array) $actual;

            foreach (array_keys($expectedFields + $actualFields) as $key) {
                $child = $pointer.'/'.str_replace(['~', '/'], ['~0', '~1'], (string) $key);
                $before = array_key_exists($key, $expectedFields) ? $expectedFields[$key] : (object) ['isMissing' => true];
                $after = array_key_exists($key, $actualFields) ? $actualFields[$key] : (object) ['isMissing' => true];
                self::collectDifferences($before, $after, $child, $mismatches);
            }

            return;
        }

        $mismatches[$pointer] = (object) compact('expected', 'actual');
    }

    private function validateDivergence(string $key, mixed $divergence): void
    {
        foreach (['reason', 'decision', 'review_by'] as $requiredField) {
            if (! is_string($divergence->{$requiredField} ?? null) || trim($divergence->{$requiredField}) === '') {
                throw new RuntimeException("{$key} requires {$requiredField}.");
            }
        }

        $today = new DateTimeImmutable('today', new DateTimeZone('UTC'));
        $review = DateTimeImmutable::createFromFormat('!Y-m-d', $divergence->review_by, $today->getTimezone());

        if ($review === false || $review->format('Y-m-d') !== $divergence->review_by || $review < $today) {
            throw new RuntimeException("{$key} has an invalid or expired review_by date.");
        }

        if (! ($divergence->changes ?? null) instanceof stdClass || (array) $divergence->changes === []) {
            throw new RuntimeException("{$key} requires at least one exact field change.");
        }

        foreach ($divergence->changes as $pointer => $change) {
            if (! str_starts_with($pointer, '/') || ! $change instanceof stdClass
                || ! property_exists($change, 'expected') || ! property_exists($change, 'actual')) {
                throw new RuntimeException("{$key} has an invalid field change at {$pointer}.");
            }
        }
    }

    /** @return array{string, string} */
    private static function scenarioParts(string $scenario): array
    {
        if (! preg_match('|^[a-z][a-z0-9-]*/[a-z][a-z0-9-]*$|D', $scenario)) {
            throw new RuntimeException("Invalid rendered UI scenario: {$scenario}.");
        }

        return explode('/', $scenario, 2);
    }

    private static function hasSameValue(mixed $expected, mixed $actual): bool
    {
        if ($expected instanceof stdClass && $actual instanceof stdClass) {
            $expectedFields = (array) $expected;
            $actualFields = (array) $actual;

            if (count($expectedFields) !== count($actualFields)) {
                return false;
            }

            foreach ($expectedFields as $key => $value) {
                if (! array_key_exists($key, $actualFields) || ! self::hasSameValue($value, $actualFields[$key])) {
                    return false;
                }
            }

            return true;
        }

        if (is_array($expected) && is_array($actual)) {
            if (count($expected) !== count($actual)) {
                return false;
            }

            foreach ($expected as $index => $value) {
                if (! self::hasSameValue($value, $actual[$index])) {
                    return false;
                }
            }

            return true;
        }

        return $expected === $actual;
    }

    private static function displayValue(mixed $value): string
    {
        return $value instanceof stdClass && (array) $value === ['isMissing' => true]
            ? '(missing)'
            : json_encode($value, self::JSON_FLAGS);
    }

    private static function readObject(string $path): stdClass
    {
        $contents = file_get_contents($path);

        if ($contents === false) {
            throw new RuntimeException("Could not read {$path}.");
        }

        return self::decodeObject($contents);
    }

    private static function decodeObject(string $contents): stdClass
    {
        $value = json_decode($contents, flags: JSON_THROW_ON_ERROR);

        if (! $value instanceof stdClass) {
            throw new RuntimeException('Rendered UI parity JSON must be an object.');
        }

        return $value;
    }
}
