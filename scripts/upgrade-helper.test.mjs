import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const behaviourScript = path.join(
    repoRoot,
    'standards/php/upgrade/tests/behaviour.php',
);

test('upgrade helper behavioural regressions (PHP)', () => {
    const result = spawnSync('php', [behaviourScript], {
        encoding: 'utf8',
        cwd: repoRoot,
    });

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout || 'php behaviour.php failed',
    );
    assert.match(result.stdout, /behaviour: ok/);
});
