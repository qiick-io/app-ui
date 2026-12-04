import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { findBrowserOriginViolations } from '../standards/scripts/check-browser-origins.mjs';

/** Builds an isolated product with the specified source files and allowlist. */
function makeProduct(testContext, files, allowlist = { origins: {} }) {
    const root = fs.mkdtempSync(
        path.join(os.tmpdir(), 'qiick-browser-origins-'),
    );
    testContext.after(() => fs.rmSync(root, { force: true, recursive: true }));

    for (const [file, text] of Object.entries({
        ...files,
        'standards/third-party-origins.json': JSON.stringify(allowlist),
    })) {
        const absolutePath = path.join(root, file);
        fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
        fs.writeFileSync(absolutePath, text);
    }

    return root;
}

test('finds third-party browser requests in sources, production chunks and CSP', (testContext) => {
    const root = makeProduct(testContext, {
        'resources/css/app.css': '@import "https://fonts.example/styles.css";',
        'resources/views/app.blade.php': `
            <script src="https://cdn.example:8443/app.js"></script>
            <link rel="preconnect" href="https://assets.example">
            <meta http-equiv="Content-Security-Policy" content="img-src 'self' https://images.example">
        `,
        'resources/js/page.tsx': `
            <img src={'https://gravatar.example/avatar'} />
            <img srcSet="https://small.example/avatar 1x, https://large.example/avatar 2x" />
            <iframe src="https://frames.example/embed" />
            fetch('https://events.example/collect');
            const analyticsEndpoint = 'https://analytics.example/collect';
            navigator.sendBeacon(analyticsEndpoint, payload);
            xhr.open('POST', 'https://logs.example/report');
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png');
        `,
        'public/build/assets/app.js':
            'p.src="https://tag.example/script.js";n("link",{rel:"stylesheet",href:"https://css.example/site.css"});',
        'public/build/assets/app.css':
            'body{background:url(//static.example/bg.png)}',
        'config/security.php': `return [
            'csp' => "default-src 'self'; connect-src wss://events.example:9000",
            'script-src' => ['cdn2.example'],
        ];`,
    });

    const findings = findBrowserOriginViolations(root, {
        shouldRequireBuild: true,
    });

    assert.deepEqual(
        findings
            .map((finding) => finding.match(/: (\S+) is missing/)?.[1])
            .sort(),
        [
            'http://cdn2.example',
            'http://static.example',
            'https://analytics.example',
            'https://assets.example',
            'https://cdn.example:8443',
            'https://cdn2.example',
            'https://css.example',
            'https://events.example',
            'https://fonts.example',
            'https://frames.example',
            'https://gravatar.example',
            'https://images.example',
            'https://large.example',
            'https://logs.example',
            'https://small.example',
            'https://static.example',
            'https://tag.example',
            'https://{s}.tile.openstreetmap.org',
            'wss://events.example:9000',
        ].sort(),
    );
    assert.ok(
        findings.some((finding) =>
            finding.startsWith('resources/views/app.blade.php:2:'),
        ),
    );
});

test('finds an origin after leading whitespace in a quoted destination', (testContext) => {
    const root = makeProduct(testContext, {
        'resources/js/page.js': 'fetch(` https://external.example/collect`);',
    });

    assert.deepEqual(findBrowserOriginViolations(root), [
        'resources/js/page.js:1: https://external.example is missing from standards/third-party-origins.json.',
    ]);
});

test('accepts documented loads and ignores local assets, navigation, examples and comments', (testContext) => {
    const root = makeProduct(
        testContext,
        {
            'resources/views/app.blade.php': `
                {{-- <script src="https://comment.example/app.js"></script> --}}
                <a href="https://docs.example">Documentation</a>
                <link rel="canonical" href="https://app.example">
                <img src="/assets/avatar.png">
                <svg xmlns="http://www.w3.org/2000/svg"></svg>
            `,
            'resources/js/page.tsx': `
                // fetch("https://comment.example/collect");
                const example = 'https://example.test/issuer';
                <iframe src="https://EMBED.example:443/feature?session=ignored" />
            `,
            'resources/css/app.css':
                'body { background: url(data:image/png;base64,abc); }',
            'public/build/assets/app.js.map':
                '{"source": "fetch(\\"https://debug.example\\")"}',
            'public/build/assets/app.js':
                'n("a",{href:"https://docs.example"});var links={baseUrl:"https://pusher.com"};',
            'config/http-basics.php': `return ['csp' => "img-src 'self' data: https:; connect-src ws: wss: https:", 'secure' => str_starts_with(env('APP_URL'), 'https://')];`,
        },
        { origins: { 'https://embed.example': 'A documented embedded view.' } },
    );

    assert.deepEqual(
        findBrowserOriginViolations(root, { shouldRequireBuild: true }),
        [],
    );
});

test('requires a valid origin, reason, and build when checking a production build', (testContext) => {
    const invalid = makeProduct(
        testContext,
        {},
        {
            origins: {
                'https://*.example': 'Too broad',
                'https://cdn.example/path': 'A path is not an origin',
                'https://frame.example': ' ',
            },
        },
    );
    const empty = makeProduct(testContext, {});

    assert.equal(findBrowserOriginViolations(invalid).length, 3);
    assert.match(
        findBrowserOriginViolations(empty, { shouldRequireBuild: true }).join(
            '\n',
        ),
        /No CSS or JavaScript/,
    );
});

test('requires the scoped OIDC reason and still checks literal frames on the logout page', (testContext) => {
    const files = {
        'resources/js/pages/oauth/frontchannel-logout.tsx':
            '<iframe src={iframeUrl} /><iframe src="https://tracker.example/" />',
    };
    const withoutReason = makeProduct(testContext, files);
    const withReason = makeProduct(testContext, files, {
        origins: {},
        oidcFrontchannelLogout:
            'The browser contacts registered relying parties to end their sessions.',
    });

    assert.match(
        findBrowserOriginViolations(withoutReason).join('\n'),
        /Document oidcFrontchannelLogout/,
    );
    assert.deepEqual(findBrowserOriginViolations(withReason), [
        'resources/js/pages/oauth/frontchannel-logout.tsx:1: https://tracker.example is missing from standards/third-party-origins.json.',
    ]);
});
