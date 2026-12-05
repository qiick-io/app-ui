import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { reportDependencyBaseline } from '../standards/scripts/check-dependency-baseline.mjs';

/** Repositories with only the files inspected by the offline report. */
function fixture(testContext, files) {
    const root = fs.mkdtempSync(
        path.join(os.tmpdir(), 'qiick-dependency-baseline-'),
    );
    testContext.after(() => fs.rmSync(root, { force: true, recursive: true }));

    for (const [file, contents] of Object.entries(files)) {
        fs.writeFileSync(
            path.join(root, file),
            typeof contents === 'string' ? contents : JSON.stringify(contents),
        );
    }

    return root;
}

function application(
    testContext,
    {
        composer = {},
        composerLock = {},
        npm = {},
        npmRoot = npm,
        npmPackages = {},
        node = '26',
    } = {},
) {
    return fixture(testContext, {
        '.nvmrc': node,
        'composer.json': { name: 'qiick/test-core', ...composer },
        'composer.lock': composerLock,
        'package.json': npm,
        'package-lock.json': {
            lockfileVersion: 3,
            packages: { '': npmRoot, ...npmPackages },
        },
    });
}

function forDependency(findings, dependency) {
    return findings.filter((finding) => finding.includes(`[${dependency}]`));
}

test('reports required dependencies and ignores unused optional capabilities', (testContext) => {
    const root = application(testContext, {
        composer: { require: { php: '^8.4' } },
        npm: { engines: { node: '26.x' } },
    });
    const findings = reportDependencyBaseline(root, { app: true });

    assert.deepEqual(forDependency(findings, 'laravel/framework'), [
        'dependency baseline [REPORT]: composer.json [laravel/framework] expected require ^13.44.1 | actual missing (lock missing)',
    ]);
    assert.deepEqual(forDependency(findings, 'laravel/horizon'), []);
    assert.deepEqual(forDependency(findings, 'recharts'), []);
    assert.deepEqual(forDependency(findings, 'node'), []);
    assert.deepEqual(forDependency(findings, 'php'), []);
    assert.deepEqual(reportDependencyBaseline(root, {}), []);
});

test('reports planned F26 adoption only while a documented divergence is current', (testContext) => {
    const dependency = 'qiick/excubia-core';
    const externa = application(testContext, {
        composer: { name: 'qiick/externa-core' },
    });
    const instituta = application(testContext, {
        composer: { name: 'qiick/instituta-core' },
    });
    const report = (root, today) =>
        forDependency(
            reportDependencyBaseline(root, { app: true }, { today }),
            dependency,
        );

    assert.deepEqual(report(externa, '2026-12-31'), [
        'dependency baseline [REPORT]: composer.json [qiick/excubia-core] expected require a stable tag or caret range (F26) | actual planned adoption until 2026-12-31. Excubia observability has yet to be adopted and is due before Externa 1.6.0. https://github.com/qiick-io/externa-core/issues/853',
    ]);

    for (const findings of [
        report(instituta, '2026-12-31'),
        report(externa, '2027-01-01'),
    ]) {
        assert.deepEqual(findings, [
            'dependency baseline [REPORT]: composer.json [qiick/excubia-core] expected require a stable tag or caret range (F26) | actual missing (lock missing)',
        ]);
    }
});

test('continues checking the F26 package version when the dashboard has installed it', (testContext) => {
    const dependency = 'qiick/excubia-core';
    const root = application(testContext, {
        composer: {
            name: 'qiick/excubia-app',
            require: { [dependency]: 'dev-develop as 1.0.0-rc.2' },
        },
        composerLock: {
            packages: [{ name: dependency, version: 'dev-develop' }],
        },
    });
    const findings = forDependency(
        reportDependencyBaseline(root, { app: true }, { today: '2026-12-05' }),
        dependency,
    );

    assert.equal(findings.length, 2);
    assert.match(
        findings[0],
        /require a stable tag or caret range \(F26\).*actual require "dev-develop as 1\.0\.0-rc\.2"/,
    );
    assert.match(
        findings[1],
        /composer\.lock.*actual packages qiick\/excubia-core@dev-develop/,
    );
});

test('compares Composer ranges and lock placement and shows actual prerelease refs', (testContext) => {
    const root = application(testContext, {
        composer: {
            'minimum-stability': 'beta',
            require: {
                'laravel/fortify': '^1.44',
                'qiick/laravel-access': 'dev-develop as 0.1.0-beta.4',
            },
            'require-dev': {
                'laravel/framework': '^13.17',
                'larastan/larastan': '^3.9',
            },
        },
        composerLock: {
            packages: [
                {
                    name: 'qiick/laravel-access',
                    version: 'dev-develop',
                    source: { reference: '0123456789abcdef' },
                },
                { name: 'larastan/larastan', version: 'v3.15.0' },
            ],
            'packages-dev': [
                { name: 'laravel/framework', version: 'v13.45.0' },
                { name: 'laravel/fortify', version: 'v1.44.1-beta.1' },
            ],
        },
    });
    const findings = reportDependencyBaseline(root, { app: true });

    assert.match(
        forDependency(findings, 'laravel/framework')[0],
        /expected require \^13\.44\.1.*actual require-dev "\^13\.17".*v13\.45\.0/,
    );
    assert.match(
        forDependency(findings, 'laravel/framework')[1],
        /composer\.lock.*expected packages stable.*actual packages-dev/,
    );
    assert.match(
        forDependency(findings, 'laravel/fortify')[0],
        /v1\.44\.1-beta\.1/,
    );
    assert.match(
        forDependency(findings, 'qiick/laravel-access')[0],
        /dev-develop as 0\.1\.0-beta\.4.*0123456789abcdef/,
    );
    assert.match(
        forDependency(findings, 'qiick/laravel-access')[1],
        /expected packages a stable tagged version.*dev-develop #0123456789abcdef/,
    );
    assert.deepEqual(forDependency(findings, 'larastan/larastan'), []);
    assert.match(
        forDependency(findings, 'minimum-stability')[0],
        /expected stable.*actual beta/,
    );
});

test('checks Vite alias, override and actual target independently', (testContext) => {
    const alias = 'npm:@voidzero-dev/vite-plus-core@8.3.8001';
    const root = application(testContext, {
        npm: {
            devDependencies: { vite: alias },
            overrides: { vite: 'npm:@voidzero-dev/vite-plus-core@8.3.8002' },
        },
        npmPackages: {
            'node_modules/vite': { name: 'vite', version: '8.3.8001' },
        },
    });
    const findings = forDependency(
        reportDependencyBaseline(root, { app: true }),
        'vite',
    );

    assert.equal(findings.length, 2);
    assert.match(
        findings[0],
        /package\.json.*expected overrides .*8001.*actual overrides .*8002/,
    );
    assert.match(
        findings[1],
        /package-lock\.json.*expected @voidzero-dev\/vite-plus-core@8\.3\.8001.*actual vite@8\.3\.8001/,
    );

    const alignedRoot = application(testContext, {
        npm: { devDependencies: { vite: alias }, overrides: { vite: alias } },
        npmPackages: {
            'node_modules/vite': {
                name: '@voidzero-dev/vite-plus-core',
                version: '8.3.8001',
            },
        },
    });

    assert.deepEqual(
        forDependency(
            reportDependencyBaseline(alignedRoot, { app: true }),
            'vite',
        ),
        [],
    );
});

test('checks optional native npm lock root sections without loading a platform binary', (testContext) => {
    const linux = '@rollup/rollup-linux-x64-gnu';
    const windows = '@rollup/rollup-win32-x64-msvc';
    const npm = {
        optionalDependencies: { [linux]: '4.68.9', [windows]: '4.68.9' },
    };
    const root = application(testContext, {
        npm,
        npmRoot: { ...npm, dependencies: { [windows]: '4.68.9' } },
        npmPackages: {
            [`node_modules/${linux}`]: {
                version: '4.68.9',
                os: ['linux'],
                cpu: ['x64'],
                optional: true,
            },
            [`node_modules/${windows}`]: {
                version: '4.68.9',
                os: ['win32'],
                cpu: ['x64'],
                optional: true,
            },
        },
    });
    const findings = reportDependencyBaseline(root, { app: true });

    assert.deepEqual(forDependency(findings, linux), []);
    assert.match(
        forDependency(findings, windows)[0],
        /package-lock\.json.*expected root optionalDependencies.*actual root dependencies.*optionalDependencies/,
    );
});

test('accepts a compatible lock update and reports low floors, new majors and 0.x line changes', (testContext) => {
    const npm = {
        dependencies: {
            i18next: '^27.2.2',
            'react-i18next': '^18.0.3',
            'lucide-react': '^1.83.0',
            'class-variance-authority': '^0.7.1',
        },
    };
    const root = application(testContext, {
        npm,
        npmPackages: {
            'node_modules/i18next': { version: '27.2.11' },
            'node_modules/react-i18next': { version: '18.0.2' },
            'node_modules/lucide-react': { version: '2.0.0' },
            'node_modules/class-variance-authority': { version: '0.8.0' },
        },
    });
    const findings = reportDependencyBaseline(root, { app: true });

    assert.deepEqual(forDependency(findings, 'i18next'), []);
    assert.match(
        forDependency(findings, 'react-i18next')[0],
        /expected stable >=18\.0\.3.*actual 18\.0\.2/,
    );
    assert.match(
        forDependency(findings, 'lucide-react')[0],
        /expected stable >=1\.83\.0.*actual 2\.0\.0/,
    );
    assert.match(
        forDependency(findings, 'class-variance-authority')[0],
        /expected stable >=0\.7\.1.*actual 0\.8\.0/,
    );
});

test('reports a package against the library stack and preserves the HTTP Basics dev database scope', (testContext) => {
    const root = fixture(testContext, {
        'composer.json': {
            name: 'qiick/laravel-http-basics',
            require: {
                php: '^8.4',
                'illuminate/support': '^12.0 || ^13.0',
                'illuminate/http': '^13.0',
            },
            'require-dev': {
                'illuminate/database': '^12.0 || ^13.0',
                'pestphp/pest': '^4.0',
            },
        },
    });
    const findings = reportDependencyBaseline(root, { package: true });

    assert.deepEqual(forDependency(findings, 'pestphp/pest'), []);
    assert.deepEqual(forDependency(findings, 'illuminate/database'), []);
    assert.deepEqual(forDependency(findings, 'illuminate/support'), []);
    assert.match(
        forDependency(findings, 'illuminate/http')[0],
        /expected require \^12\.0 \|\| \^13\.0.*actual require "\^13\.0"/,
    );
    assert.ok(findings.every((finding) => finding.includes('composer.json')));
});

test('scopes the dated Externa exception and surfaces drift after its review date', (testContext) => {
    const root = application(testContext, {
        composer: { name: 'qiick/externa-core', require: { php: '^8.4.28' } },
        npm: {
            engines: { node: '24.x' },
            dependencies: { i18next: '^26.7.1', react: '^19.0.0' },
        },
        npmPackages: { 'node_modules/i18next': { version: '26.7.1' } },
        node: '24',
    });
    const current = reportDependencyBaseline(
        root,
        { app: true },
        { today: '2027-01-31' },
    );
    const expired = reportDependencyBaseline(
        root,
        { app: true },
        { today: '2027-02-01' },
    );

    assert.deepEqual(forDependency(current, 'i18next'), []);
    assert.deepEqual(forDependency(current, 'node'), []);
    assert.deepEqual(forDependency(current, 'php'), []);
    assert.match(
        forDependency(current, 'react')[0],
        /expected dependencies \^19\.3\.1/,
    );
    assert.match(
        forDependency(expired, 'npm:i18next')[0],
        /review_by on or after 2027-02-01.*actual review_by 2027-01-31/,
    );
    assert.match(
        forDependency(expired, 'i18next')[0],
        /actual dependencies "\^26\.7\.1".*26\.7\.1/,
    );
    assert.ok(
        forDependency(expired, 'node').some((finding) =>
            finding.includes('.nvmrc'),
        ),
    );
});

test('requires a valid calendar date and complete decision for a repo exception', (testContext) => {
    const root = application(testContext);
    const config = {
        app: true,
        dependencyBaseline: {
            divergences: {
                'npm:react': {
                    reason: 'Release lane',
                    decision: 'Align after release',
                    review_by: '2027-02-31',
                },
                'npm:i18next': {
                    reason: 'Release lane',
                    decision: 'Align after release',
                    review_by: '2027-02-28',
                },
                'npm:react-i18next': {
                    reason: 'Release lane',
                    review_by: '2027-02-28',
                },
            },
        },
    };
    const findings = reportDependencyBaseline(root, config, {
        today: '2026-12-05',
    });

    assert.match(
        forDependency(findings, 'npm:react')[0],
        /qiick-standards\.json.*2027-02-31/,
    );
    assert.match(forDependency(findings, 'react')[0], /actual missing/);
    assert.deepEqual(forDependency(findings, 'i18next'), []);
    assert.match(
        forDependency(findings, 'npm:react-i18next')[0],
        /incomplete exception/,
    );
});
