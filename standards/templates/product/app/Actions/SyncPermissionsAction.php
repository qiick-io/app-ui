<?php

declare(strict_types=1);

namespace App\Actions;

use App\Enums\PermissionEnum;
use App\Enums\RoleEnum;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/** Apply the permission vocabulary while preserving existing administrator choices. */
final class SyncPermissionsAction
{
    public function execute(bool $shouldPrune): void
    {
        DB::transaction(function () use ($shouldPrune): void {
            foreach (RoleEnum::cases() as $role) {
                Role::query()->firstOrCreate(['name' => $role->value, 'guard_name' => 'web']);
            }

            // Serialize syncs so only the writer of a new permission grants it by default.
            $admin = Role::query()->where('name', RoleEnum::Admin->value)
                ->where('guard_name', 'web')->lockForUpdate()->firstOrFail();
            $permissions = PermissionEnum::cases();

            foreach ($permissions as $permission) {
                $storedPermission = Permission::query()->firstOrCreate([
                    'name' => $permission->value,
                    'guard_name' => 'web',
                ]);

                if ($storedPermission->wasRecentlyCreated) {
                    $admin->givePermissionTo($storedPermission);
                }
            }

            if ($shouldPrune) {
                Permission::query()->where('guard_name', 'web')
                    ->whereNotIn('name', array_column($permissions, 'value'))->delete();
            }
        }, attempts: 3);

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
