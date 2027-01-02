<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\User;
use App\Services\SetupLinkService;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia;
use PDOException;
use RuntimeException;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

/** Exercise first-run behavior and the generated HTTP trust boundaries. */
final class ProductScaffoldTest extends TestCase
{
    use RefreshDatabase;

    public function test_health_does_not_need_authentication_or_a_session(): void
    {
        $this->getJson('/health/live')->assertOk()->assertExactJson(['status' => 'ok']);
        $this->getJson('/health/ready')->assertOk()->assertJsonPath('checks.database', 'ok');

        DB::shouldReceive('connection')->once()->andThrow(new \RuntimeException('private configuration'));
        $this->getJson('/health/live')->assertOk();
        $this->getJson('/health/ready')->assertServiceUnavailable()
            ->assertExactJson(['status' => 'fail', 'checks' => ['database' => 'fail']]);
    }

    public function test_first_owner_setup_rotates_and_consumes_the_link(): void
    {
        $this->artisan('__PRODUCT_COMMAND__:sync-permissions')->assertSuccessful();
        $this->withoutVite()->get('/setup')->assertInertia(fn (AssertableInertia $page) => $page->component('auth/setup'));
        $this->assertFalse(Route::has('register'));

        $setup = app(SetupLinkService::class);
        $oldToken = $setup->issue();
        $token = $setup->issue();
        $this->assertNotNull($token);
        $this->assertNotNull($oldToken);

        $owner = [
            'name' => 'Example Owner',
            'email' => 'owner@example.test',
            'password' => 'Fresh-example-password-2026',
            'password_confirmation' => 'Fresh-example-password-2026',
        ];

        $this->postJson('/setup', $owner + ['setup_token' => $oldToken])
            ->assertUnprocessable()->assertJsonValidationErrors('setup_token');
        $this->post('/setup', $owner + ['setup_token' => $token])->assertRedirectToRoute('dashboard');
        $this->assertTrue(User::query()->sole()->hasRole('super-admin'));

        Auth::logout();
        $this->postJson('/setup', $owner + ['setup_token' => $token])
            ->assertUnprocessable()->assertJsonValidationErrors('setup_token');
        $this->get('/setup')->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('auth/setup-closed'));
        $this->assertNull($setup->issue());
    }

    public function test_setup_migration_can_resume_after_its_table_was_created(): void
    {
        $setupRows = DB::table('first_run_setup');
        $setupRows->delete();
        $migration = require database_path('migrations/0001_01_01_000003_create_first_run_setup_table.php');

        $migration->up();
        $this->assertDatabaseHas('first_run_setup', ['id' => 1, 'is_claimed' => false]);

        $setupRows->where('id', 1)->update(['is_claimed' => true]);
        $migration->up();
        $this->assertDatabaseHas('first_run_setup', ['id' => 1, 'is_claimed' => true]);
    }

    public function test_only_configured_proxies_can_forward_client_metadata(): void
    {
        Route::get('/proxy-test', fn (Request $request) => [
            'ip' => $request->ip(),
            'isSecure' => $request->isSecure(),
            'host' => $request->getHost(),
        ]);

        $headers = [
            'X-Forwarded-For' => '203.0.113.7',
            'X-Forwarded-Proto' => 'https',
            'X-Forwarded-Host' => 'other.example.test',
        ];
        $url = 'http://product.example.test/proxy-test';
        $proxy = '192.0.2.10';
        config(['trustedproxy.proxies' => []]);
        $this->withServerVariables(['REMOTE_ADDR' => $proxy])->getJson($url, $headers)
            ->assertExactJson(['ip' => $proxy, 'isSecure' => false, 'host' => 'product.example.test']);

        config(['trustedproxy.proxies' => [$proxy]]);
        $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.11'])->getJson($url, $headers)
            ->assertExactJson(['ip' => '192.0.2.11', 'isSecure' => false, 'host' => 'product.example.test']);
        $this->withServerVariables(['REMOTE_ADDR' => $proxy])->getJson($url, $headers)
            ->assertExactJson(['ip' => '203.0.113.7', 'isSecure' => true, 'host' => 'product.example.test']);
    }

    public function test_permission_sync_keeps_an_admins_existing_choices(): void
    {
        $this->artisan('__PRODUCT_COMMAND__:sync-permissions')->assertSuccessful();

        $admin = Role::findByName('admin', 'web');
        $admin->revokePermissionTo('can-edit-users');
        $this->artisan('__PRODUCT_COMMAND__:sync-permissions')->assertSuccessful();

        $this->assertTrue($admin->refresh()->hasPermissionTo('can-show-users'));
        $this->assertFalse($admin->hasPermissionTo('can-edit-users'));
    }

    public function test_html_errors_use_inertia_and_api_errors_stay_json(): void
    {
        $this->get('/missing-browser-page')->assertRedirectToRoute('login');
        $this->withoutVite()->actingAs(User::factory()->create());
        Route::middleware('web')->get('/forbidden-for-test', fn () => abort(403));
        $this->get('/forbidden-for-test')->assertForbidden()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('errors/error-page')->where('status', 403));
        $this->get('/missing-browser-page')->assertNotFound()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('errors/error-page')->where('isSignedIn', true));

        $this->getJson('/api/v1/missing')->assertNotFound()->assertJsonStructure(['message']);
    }

    public function test_inertia_requests_get_the_error_page_for_every_error_status(): void
    {
        config(['app.debug' => false]);
        $this->withoutVite()->actingAs(User::factory()->create());
        Route::middleware('web')->get('/throttled-for-test', fn () => abort(429, headers: ['Retry-After' => '30']));
        Route::middleware('web')->post('/failing-for-test', fn () => throw new RuntimeException('boom'));
        // The headers Inertia's client sends, with the current asset version so a GET is not sent to reload.
        $inertia = ['X-Inertia' => 'true', 'X-Requested-With' => 'XMLHttpRequest', 'Accept' => 'text/html, application/xhtml+xml',
            'X-Inertia-Version' => (string) app(HandleInertiaRequests::class)->version(Request::create('/'))];

        $this->withSession(['_flash' => ['old' => ['success'], 'new' => []], 'success' => 'Key created'])
            ->get('/throttled-for-test', $inertia)->assertTooManyRequests()->assertHeader('Retry-After', '30')
            ->assertJsonPath('component', 'errors/error-page')->assertJsonPath('props.status', 503)
            ->assertJsonPath('props.isRetryable', true)->assertSessionHas('success', 'Key created');
        $this->post('/failing-for-test', [], $inertia)->assertInternalServerError()
            ->assertJsonPath('props.status', 500)->assertJsonPath('props.isRetryable', false);
    }

    public function test_an_expired_session_never_goes_back_to_another_site(): void
    {
        Route::middleware('web')->post('/expired-for-test', fn () => abort(419));

        $this->post('/expired-for-test', [], ['Referer' => 'https://attacker.example/phish'])
            ->assertStatus(303)->assertRedirectToRoute('login')->assertSessionHas('warning');
    }

    public function test_caught_and_uncaught_database_errors_use_safe_reporting(): void
    {
        $databaseError = new QueryException(
            'sqlite',
            'select * from users where email = ?',
            ['owner@example.test'],
            new PDOException('synthetic database failure', 23000),
        );
        Log::shouldReceive('error')->twice()->with('Database operation failed.', [
            'exception_class' => QueryException::class,
            'exception_code' => 23000,
        ]);

        report(new RuntimeException('Account lookup failed', previous: $databaseError));
        Route::get('/api/database-error-for-test', static fn (): never => throw $databaseError);
        $this->getJson('/api/database-error-for-test')->assertInternalServerError();
    }
}
