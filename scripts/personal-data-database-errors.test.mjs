import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

test('the PHP database reporter logs only class and code and stops raw reporting', () => {
    const reporter = fileURLToPath(
        new URL(
            '../standards/templates/product/app/Services/PersonalDataDatabaseErrorService.php',
            import.meta.url,
        ),
    );
    const result = spawnSync(
        'php',
        [
            '-r',
            `
namespace Illuminate\\Support\\Facades {
    final class Log {
        public static function error(string $message, array $context): void {
            echo json_encode([$message, $context], JSON_THROW_ON_ERROR), "\\n";
        }
    }
}
namespace {
    require $argv[1];
    $reporter = new App\\Services\\PersonalDataDatabaseErrorService;
    $databaseError = new PDOException("SQL select for private@example.test", 23000);
    $wrappedError = new RuntimeException("Failure involving private@example.test", 99, $databaseError);
    echo json_encode([
        $reporter->report(new RuntimeException("Unrelated failure")),
        $reporter->report($databaseError),
        $reporter->report($wrappedError),
    ], JSON_THROW_ON_ERROR);
}
`,
            reporter,
        ],
        { encoding: 'utf8' },
    );

    assert.equal(result.status, 0, result.stderr);
    const entry = [
        'Database operation failed.',
        { exception_class: 'PDOException', exception_code: 23000 },
    ];
    assert.deepEqual(result.stdout.trim().split('\n').map(JSON.parse), [
        entry,
        entry,
        [null, false, false],
    ]);
});
