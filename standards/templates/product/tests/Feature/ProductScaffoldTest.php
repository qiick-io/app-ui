<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\User;
use App\Services\SetupLinkService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

/** Exercise the generated setup, permissions and public probe routes. */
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
}
