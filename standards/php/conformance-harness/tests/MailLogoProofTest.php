<?php

declare(strict_types=1);

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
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

function mailLogoPngBytes(): string
{
    return (string) base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', true);
}

function mailLogoJpegBytes(): string
{
    $image = imagecreatetruecolor(32, 32);
    imagefilledrectangle($image, 0, 0, 31, 31, (int) imagecolorallocate($image, 20, 80, 160));
    ob_start();
    imagejpeg($image, null, 90);

    return (string) ob_get_clean();
}

function serveMailLogo(string $uri, string $bytes, string $contentType): void
{
    Route::get($uri, static function () use ($bytes, $contentType) {
        return response($bytes, 200, ['Content-Type' => $contentType]);
    });
}

function mailLogoHtml(string $source, ?string $altText = 'Example App'): string
{
    $altAttribute = $altText === null ? '' : ' alt="'.$altText.'"';

    return '<table class="wrapper"><tr><td><table class="content"><tr><td class="header"><img src="'.$source.'" class="logo"'.$altAttribute.'></td></tr><tr><td class="body">Body</td></tr></table></td></tr></table>';
}

function deleteMailLogoFixture(string $productRoot): void
{
    if (! is_dir($productRoot)) {
        return;
    }

    $paths = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($productRoot, FilesystemIterator::SKIP_DOTS),
        RecursiveIteratorIterator::CHILD_FIRST,
    );

    foreach ($paths as $fileInfo) {
        $fileInfo->isDir() ? rmdir($fileInfo->getPathname()) : unlink($fileInfo->getPathname());
    }

    rmdir($productRoot);
}

describe('C86 transactional mail logo', function (): void {
    beforeEach(function (): void {
        config(['app.url' => 'https://app.test']);
        serveMailLogo('/apple-touch-icon.png', mailLogoPngBytes(), 'image/png');
        serveMailLogo('/logo.jpg', mailLogoJpegBytes(), 'image/jpeg');
        serveMailLogo('/branding/logo', mailLogoPngBytes(), 'image/png');
        Route::get('/branding/streamed', static function () {
            return response()->stream(static function (): void {
                echo mailLogoPngBytes();
            }, 200, ['Content-Type' => 'image/png']);
        });
        serveMailLogo('/login', '<html>Sign in</html>', 'text/html');
        serveMailLogo('/branding/mark', '<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'image/svg+xml');
        serveMailLogo('/logo.webp', 'RIFF....WEBP', 'image/webp');
        serveMailLogo('/truncated.jpg', "\xFF\xD8\xFF\xE0\x00\x10JFIF\x00\x01", 'image/jpeg');
        serveMailLogo('/partial.jpg', substr(mailLogoJpegBytes(), 0, -12), 'image/jpeg');
        Route::get('/origin-logo.png', static function (Request $request) {
            if ($request->getHost() === 'app.test' && $request->isSecure()) {
                return response(mailLogoPngBytes(), 200, ['Content-Type' => 'image/png']);
            }

            return response('<html>Sign in</html>', 200, ['Content-Type' => 'text/html']);
        });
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

    it('passes when the branding route streams a PNG', function (): void {
        runMailLogoCheck([
            'transactionalMailHtml' => static fn (): string => mailLogoHtml('https://app.test/branding/streamed'),
        ]);

        expect(true)->toBeTrue();
    });

    it('passes when the advertised HTTPS origin serves the PNG', function (): void {
        runMailLogoCheck([
            'transactionalMailHtml' => static fn (): string => mailLogoHtml('https://app.test/origin-logo.png'),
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
        try {
            runMailLogoCheck([
                'transactionalMailHtml' => static fn (): string => $html,
            ]);
            throw new RuntimeException('C86 accepted mail HTML that should fail.');
        } catch (ConformanceCheckNotApplicableException $notApplicable) {
            throw new RuntimeException('C86 skipped instead of failing: '.$notApplicable->getMessage(), 0, $notApplicable);
        } catch (RuntimeException $failure) {
            expect($failure->getMessage())->toContain($expectedError);
        }
    })->with([
        'missing image' => ['<table class="content"><tr><td class="header">No logo</td></tr></table>', 'header <img>'],
        'body-only image' => ['<table class="content"><tr><td class="header">Brand</td></tr></table><img src="https://app.test/apple-touch-icon.png" class="logo" alt="Example App">', 'header <img>'],
        'body heading image' => ['<table class="content"><tr><td class="header">Brand</td></tr><tr><td class="body"><h1 class="header"><img src="https://app.test/apple-touch-icon.png" class="logo" alt="Example App"></h1></td></tr></table>', 'header <img>'],
        'body table header image' => ['<table class="content"><tr><td class="header">Brand</td></tr><tr><td><table><tr><td class="header"><img src="https://app.test/apple-touch-icon.png" class="logo" alt="Example App"></td></tr></table></td></tr></table>', 'header <img>'],
        'nested content table header image' => ['<table class="wrapper"><tr><td><table class="content"><tr><td>Brand</td></tr><tr><td class="body"><table class="content"><tr><td class="header"><img src="https://app.test/apple-touch-icon.png" class="logo" alt="Example App"></td></tr></table></td></tr></table></td></tr></table>', 'header <img>'],
        'missing alt' => [mailLogoHtml('https://app.test/apple-touch-icon.png', null), 'alt text'],
        'empty alt' => [mailLogoHtml('https://app.test/apple-touch-icon.png', ''), 'alt text'],
        'data-alt only' => ['<table class="content"><tr><td class="header"><img src="https://app.test/apple-touch-icon.png" class="logo" data-alt="Example App"></td></tr></table>', 'alt text'],
        'relative URL' => [mailLogoHtml('/apple-touch-icon.png'), 'absolute HTTPS'],
        'HTTP URL' => [mailLogoHtml('http://app.test/apple-touch-icon.png'), 'absolute HTTPS'],
        'other host' => [mailLogoHtml('https://cdn.example/apple-touch-icon.png'), 'rooted in APP_URL'],
        'SVG URL' => [mailLogoHtml('https://app.test/logo.svg'), 'SVG or a data URI'],
        'data URI' => [mailLogoHtml('data:image/png;base64,aaaa'), 'SVG or a data URI'],
        'WebP URL' => [mailLogoHtml('https://app.test/logo.webp'), 'PNG or JPEG'],
        'login URL' => [mailLogoHtml('https://app.test/login'), 'PNG or JPEG'],
        'extensionless SVG bytes' => [mailLogoHtml('https://app.test/branding/mark'), 'PNG or JPEG'],
        'missing PNG file' => [mailLogoHtml('https://app.test/missing-logo.png'), 'resolve to a PNG or JPEG'],
        'truncated JPEG' => [mailLogoHtml('https://app.test/truncated.jpg'), 'PNG or JPEG'],
        'partial JPEG' => [mailLogoHtml('https://app.test/partial.jpg'), 'PNG or JPEG'],
    ]);

    it('is not applicable only when the app does not send mail', function (): void {
        expect(fn () => runMailLogoCheck([]))->toThrow(ConformanceCheckNotApplicableException::class, 'C86 applies to products that send mail.');
    });

    it('fails rather than skipping when a product has only the framework mail config', function (): void {
        $productRoot = sys_get_temp_dir().'/c86-mail-product-'.bin2hex(random_bytes(4));
        mkdir($productRoot, 0777, true);
        file_put_contents($productRoot.'/artisan', "#!/usr/bin/env php\n");
        $thrown = null;

        try {
            runMailLogoCheck([], $productRoot);
        } catch (Throwable $failure) {
            $thrown = $failure;
        } finally {
            deleteMailLogoFixture($productRoot);
        }

        expect($thrown)->toBeInstanceOf(RuntimeException::class);
        expect($thrown)->not->toBeInstanceOf(ConformanceCheckNotApplicableException::class);
        expect($thrown->getMessage())->toContain('transactionalMailHtml');
    });

    it('fails rather than skipping when a sender has no transactional mail hook', function (): void {
        $productRoot = sys_get_temp_dir().'/c86-mail-product-'.bin2hex(random_bytes(4));
        mkdir($productRoot.'/resources/views/vendor/mail/html', 0777, true);
        file_put_contents($productRoot.'/artisan', "#!/usr/bin/env php\n");
        file_put_contents($productRoot.'/resources/views/vendor/mail/html/message.blade.php', '<x-mail::message></x-mail::message>');
        $thrown = null;

        try {
            runMailLogoCheck([], $productRoot);
        } catch (Throwable $failure) {
            $thrown = $failure;
        } finally {
            deleteMailLogoFixture($productRoot);
        }

        expect($thrown)->toBeInstanceOf(RuntimeException::class);
        expect($thrown)->not->toBeInstanceOf(ConformanceCheckNotApplicableException::class);
        expect($thrown->getMessage())->toContain('transactionalMailHtml');
    });
});
