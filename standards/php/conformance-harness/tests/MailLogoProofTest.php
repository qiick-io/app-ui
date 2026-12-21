<?php

declare(strict_types=1);

use Qiick\Standards\Conformance\Support\ConformanceCheckNotApplicableException;
use Qiick\Standards\Conformance\Support\ConformanceHooks;
use Qiick\Standards\Conformance\Support\ConformanceRunner;
use Qiick\Standards\Conformance\Support\SchemaInspector;

/**
 * RED / GREEN proofs of the transactional mail logo check C86.
 */

/**
 * @param  array<string, callable>  $callables
 */
function runMailLogoCheck(array $callables, ?string $basePath = null): void
{
    /** @var list<array{id: string, tag: string, description: string, decision: string}> $catalog */
    $catalog = require dirname(__DIR__, 2).'/conformance/catalog.php';
    $checksById = array_column($catalog, null, 'id');

    (new ConformanceRunner(
        $basePath ?? dirname(__DIR__),
        new ConformanceHooks([], $callables),
        new SchemaInspector,
    ))->run($checksById['C86']);
}

function mailLogoHtml(string $source, string $altText = 'Example App'): string
{
    return '<img src="'.$source.'" class="logo" alt="'.$altText.'">';
}

describe('C86 transactional mail logo', function (): void {
    beforeEach(function (): void {
        config(['app.url' => 'https://app.test']);
    });

    it('passes on an absolute HTTPS PNG rooted in APP_URL', function (): void {
        runMailLogoCheck([
            'transactionalMailHtml' => static fn (): string => mailLogoHtml('https://app.test/apple-touch-icon.png'),
        ]);

        expect(true)->toBeTrue();
    });

    it('passes on an absolute HTTPS JPEG rooted in APP_URL', function (): void {
        runMailLogoCheck([
            'transactionalMailHtml' => static fn (): string => mailLogoHtml('https://app.test/logo.jpg'),
        ]);

        expect(true)->toBeTrue();
    });

    it('passes on an extensionless HTTPS branding URL rooted in APP_URL', function (): void {
        runMailLogoCheck([
            'transactionalMailHtml' => static fn (): string => mailLogoHtml('https://app.test/branding/logo'),
        ]);

        expect(true)->toBeTrue();
    });

    it('keeps an APP_URL path prefix once', function (): void {
        config(['app.url' => 'https://app.test/app']);

        runMailLogoCheck([
            'transactionalMailHtml' => static fn (): string => mailLogoHtml('https://app.test/app/apple-touch-icon.png'),
        ]);

        expect(true)->toBeTrue();
    });

    it('goes red', function (string $html, string $expectedError): void {
        expect(fn () => runMailLogoCheck([
            'transactionalMailHtml' => static fn (): string => $html,
        ]))->toThrow(RuntimeException::class, $expectedError);
    })->with([
        'missing image' => ['<p>No logo</p>', 'header <img>'],
        'empty alt' => [mailLogoHtml('https://app.test/apple-touch-icon.png', ''), 'alt text'],
        'relative URL' => [mailLogoHtml('/apple-touch-icon.png'), 'absolute HTTPS'],
        'HTTP URL' => [mailLogoHtml('http://app.test/apple-touch-icon.png'), 'absolute HTTPS'],
        'other host' => [mailLogoHtml('https://cdn.example/apple-touch-icon.png'), 'rooted in APP_URL'],
        'SVG URL' => [mailLogoHtml('https://app.test/logo.svg'), 'SVG or a data URI'],
        'data URI' => [mailLogoHtml('data:image/png;base64,aaaa'), 'SVG or a data URI'],
        'WebP URL' => [mailLogoHtml('https://app.test/logo.webp'), 'PNG or JPEG'],
    ]);

    it('is not applicable only when the app does not send mail', function (): void {
        expect(fn () => runMailLogoCheck([]))->toThrow(ConformanceCheckNotApplicableException::class);
    });

    it('fails rather than skipping when a product sends mail', function (): void {
        $productRoot = sys_get_temp_dir().'/c86-mail-product-'.bin2hex(random_bytes(4));
        mkdir($productRoot.'/config', 0777, true);
        file_put_contents($productRoot.'/artisan', "#!/usr/bin/env php\n");
        file_put_contents($productRoot.'/config/mail.php', "<?php\nreturn [];\n");

        try {
            expect(fn () => runMailLogoCheck([], $productRoot))->toThrow(RuntimeException::class);
        } finally {
            unlink($productRoot.'/artisan');
            unlink($productRoot.'/config/mail.php');
            rmdir($productRoot.'/config');
            rmdir($productRoot);
        }
    });
});
