<?php

declare(strict_types=1);

use Qiick\BrowserParity\BrowserParityService;

require_once __DIR__.'/../../../browser-parity/BrowserParityService.php';

it('reports copy, visual order, dates and table changes by field', function (): void {
    $before = json_decode('{"fields":[{"label":"Name"},{"label":"Expires","value":"08/13/2026 08:00"}],"table":{"oversizedRows":[]},"title":"API keys"}');
    $after = json_decode('{"fields":[{"label":"Expires"},{"label":"Name","value":"08/13/2026 12:00"}],"table":{"oversizedRows":[{"row":1,"height":53}]},"title":"Keys"}');

    expect(BrowserParityService::differences($before, $after, new stdClass))->toBe([
        '/fields/0/label: expected "Name", rendered "Expires"',
        '/fields/1/label: expected "Expires", rendered "Name"',
        '/fields/1/value: expected "08/13/2026 08:00", rendered "08/13/2026 12:00"',
        '/table/oversizedRows: expected [], rendered [{"row":1,"height":53}]',
        '/title: expected "API keys", rendered "Keys"',
    ]);
});

it('allows only the approved values and detects stale exceptions', function (): void {
    $before = (object) ['title' => 'API keys'];
    $after = (object) ['title' => 'Keys'];
    $changes = json_decode('{"/title":{"expected":"API keys","actual":"Keys"}}');

    expect(BrowserParityService::differences($before, $after, $changes))->toBe([])
        ->and(BrowserParityService::differences($before, $before, $changes))->toBe([
            '/title: declared divergence is no longer present',
        ])
        ->and(BrowserParityService::differences($before, (object) ['title' => 'Access'], $changes))->toBe([
            '/title: expected "API keys", rendered "Access"',
        ]);
});

it('rejects expired browser exceptions without reading schema exceptions', function (): void {
    $standards = tmpfile();
    $path = stream_get_meta_data($standards)['uri'];

    try {
        fwrite($standards, '{"divergences":{"C1":{"review_by":"2000-01-01"}}}');
        expect((new BrowserParityService($path))->scenarios())->toContain('setup/open');

        ftruncate($standards, 0);
        rewind($standards);
        fwrite($standards, '{"uiParity":{"divergences":{"setup/open":{"reason":"Fixture difference","decision":"#1","review_by":"2000-01-01","changes":{"/pageTitle":{"expected":"Set up Externa","actual":"Set up Example"}}}}}}');

        expect(fn () => new BrowserParityService($path))->toThrow(RuntimeException::class, 'expired review_by');
    } finally {
        fclose($standards);
    }
});
