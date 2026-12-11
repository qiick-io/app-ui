# Roles and permissions

**Registry:** `@qiick/role-picker` (the user's role field); `@qiick/roles-page` for the shared Roles screen, with the shared form pattern for edit screens.

**Starter:** [RoleEnum](../standards/templates/product/app/Enums/RoleEnum.php), [PermissionEnum](../standards/templates/product/app/Enums/PermissionEnum.php), [SyncPermissionsCommand](../standards/templates/product/app/Console/Commands/SyncPermissionsCommand.php) and its [action](../standards/templates/product/app/Actions/SyncPermissionsAction.php). Wire Spatie and policies as described in the [starter guide](../standards/templates/product/README.md#wire-laravel).

## Roles page

Mount `RolesPage` from `@qiick/roles-page` in the authorized Access settings route. Use the official list filter bar and pass role rows, the paginator and policy-filtered row actions. The primary column is Name, system roles are identified by a badge, and Actions remain on the right. Use the [shared forms](forms.md) for role editing.

Signaculum keeps Access → Roles and Access → Permissions as **read-only catalogues** (role rows with their permissions; permission rows with the roles that hold them) under settings. Assignment stays on organisation membership, Users and Groups — not on the shared editable `RolesPage` create/edit flow. Record this divergence with `requiredItems: ["roles-page"]` and `divergences: { "roles-page": "…" }` in `qiick-standards.json`. Remove the divergence when the shared editable page is installed.

## Package and names

- `spatie/laravel-permission`. Permissions are cases of a string-backed `PermissionEnum`: `CanShowUsers = 'can-show-users'`, `CanCreateUsers`, `CanEditUsers`, `CanDeleteUsers`, `CanRestoreUsers`, `CanForceDeleteUsers`, `CanShowActivityLogs`, `CanUseAi` (`can-<verb>-<resource>`, kebab-case values).
- Roles are a `RoleEnum`: `super-admin` (everything, through `Gate::before`), `admin` (every permission it was granted), `reader`, plus product roles. A system role that nobody can be assigned (externa's `public`) says so in the enum.

See the [permission and API scope catalogue](permission-catalogue.md) for shared names and the mapping a product owns.

## Resolver and FormRequest

Use the installed [`qiick/laravel-access` resolver](https://github.com/qiick-io/laravel-access/blob/develop/src/EffectivePermissionResolver.php), `Qiick\Access\EffectivePermissionResolver`, for effective permissions. It accounts for direct and group grants and the configured actor and organisation context. Use the package's [FormRequest trait](https://github.com/qiick-io/laravel-access/blob/develop/src/Http/Concerns/AuthorizesWithPermissionTrait.php), `Qiick\Access\Http\Concerns\AuthorizesWithPermissionTrait`, for a request-level permission gate. It delegates to the same decision and refusal as the `permission:` middleware. For record-specific checks, use the policy via the FormRequest or Gate.

- **Signaculum** uses both package classes directly.
- **Excubia** wraps the resolver in `app/Services/EffectivePermissionResolverService.php` (`App\Services\EffectivePermissionResolverService`) and calls policies from its requests. Its adapter keeps the API actor's owner ceiling explicit.
- **Externa** has an existing adapter at `app/Services/Authorization/EffectivePermissionResolverService.php` and an app-owned `app/Http/Requests/Concerns/AuthorizesWithPermissionTrait.php`. Those paths describe Externa's adapter and its legacy compatibility. Use the package namespace in new apps.

## Role model (decision 2026-11-26)

- **Super-admin is exclusive.** A user holds super-admin alone, or any combination of the other roles. The registry's `RolePicker` (`@qiick/role-picker`) disables the other roles once super-admin is picked and clears them; the server rejects the combination with laravel-access `Qiick\Access\Rules\ExclusiveSuperAdminRoleRule` on the role field of the user requests (`['array', new ExclusiveSuperAdminRoleRule]`).
- **Permissions add up** across the selected roles; the picker says so in its helper text.
- **Human labels:** the picker shows the role's label from `RoleEnum` (`label()`), never the raw slug; without a label it title-cases the name.
- **API keys of a super-admin** reach every permission of `PermissionEnum` that the key's scopes cover (laravel-access `isWithinOwnerCeiling()`), never the `Gate::before` bypass. A product computes the grantable scopes with `isWithinOwnerCeiling()`, not `hasAssignedPermission()`, so a super-admin alone can create a key.

## Initial super admin

The account seeded for a local checkout comes from `.env`, not from a hard-coded password. The same four keys apply in every product:

```dotenv
INITIAL_SUPER_ADMIN_FIRST_NAME=Super
INITIAL_SUPER_ADMIN_LAST_NAME=Admin
INITIAL_SUPER_ADMIN_EMAIL=superadmin@example.com
INITIAL_SUPER_ADMIN_PASSWORD=
```

- `config/super_admin.php` is the only reader: `config('super_admin.first_name')`, `config('super_admin.last_name')`, `config('super_admin.email')` and `config('super_admin.password')`. `example.com` is reserved by RFC 2606, so mail to the default address goes nowhere.
- `CreateSuperAdminSeeder` creates or restores that user with the `super-admin` role. It runs **only** in `local` and `testing`, and **only** when `INITIAL_SUPER_ADMIN_PASSWORD` is non-empty; elsewhere (or with no password) it warns and creates nothing. It is idempotent on the email: an existing user keeps its password and gets the role, verified email and active flag back.
- On a server create the first admin through the one-time browser link printed by `<app>:install` or `<app>:setup-link` after migrations and permission sync. Never use `db:seed` or `migrate --seed` to get a production login. Install and upgrade sync permissions.
- Keep this seeder local to the product. Test that production and an empty password both skip creation. Use the [first-owner setup link](../standards/templates/product/README.md#wire-laravel) in deployed instances.

## User groups

Every product has groups. A product that truly has no use for them records a divergence instead of omitting them. Groups are instance-level (no organisation or team column), use soft deletes and link to users and Spatie roles through two pivots:

- `user_groups`: `id`, unique `name`, nullable `description`, timestamps and `softDeletes`.
- `user_group_user`: unique `(user_group_id, user_id)`, both foreign keys cascade, timestamps.
- `user_group_role`: unique `(user_group_id, role_id)`, both foreign keys cascade, timestamps; `role_id` points at the table configured in `config/permission.php`.
- `UserGroup::users()` uses the `UserGroupUser` pivot; `UserGroup::roles()` is a plain `belongsToMany`. `User::groups()` is the inverse membership relation. Admin routes resolve soft-deleted groups so they can be restored.
- Roles attached to a group are part of a member's effective roles: the effective-permission resolver includes direct and group roles, and the frontend shares the merged names. The six permissions are `CanShowGroups`, `CanCreateGroups`, `CanEditGroups`, `CanDeleteGroups`, `CanRestoreGroups` and `CanForceDeleteGroups`; add them to `PermissionEnum` so `<app>:sync-permissions` writes them to the database and the frontend enum.

Use the schema and model relationships above, the [list and drawer patterns](list-page.md) for administration and the [form patterns](forms.md) for validation. Cover access, membership and restore in a feature test.

## `<app>:sync-permissions`

The enum is the source; the database follows it:

- creates each missing permission, grants newly created ones to `admin`, resets the permission cache; `--prune` deletes permissions no longer in the enum;
- writes `resources/js/enums/permission-enum.ts` (`export enum PermissionEnum`), so the UI uses the same values;
- runs from `<app>:install` and `<app>:upgrade`; seeders never create permissions by hand.

(externa-core names it `permissions:sync`; new products use the `<app>:` namespace like every other command of theirs.)

## Checking

| Where                         | How                                                                                                                                                                    |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Route groups                  | `->middleware('permission:'.PermissionEnum::CanShowUsers->value)` (alias of `EnsureUserHasPermissionMiddleware`, aborts 403)                                           |
| Writes                        | `FormRequest::authorize()` → `$this->authorizePermission(PermissionEnum::CanEditUsers->value)`                                                                         |
| One record (ownership, state) | a `*Policy` method, through `Gate::authorize('update', $project)`                                                                                                      |
| Frontend                      | `HandleInertiaRequests` shares `auth: { user, permissions, roleNames, isSuperAdmin }`; `const { can } = useCan(); can(PermissionEnum.CanCreateUsers)` hides the action |

Hidden is not protected: every action the UI hides is also refused by the server, and a test proves the 403.

## Hide vs disable

Default to **hide** any action the current principal cannot perform (`useCan()` / `can.*` on the resource). **Disable with a one-line tooltip** (and keep the control focusable) only when the user needs to discover that the action exists but a temporary state blocks it (wrong status, missing prerequisite, licence limit) — never for a permanent permission miss. Server refusal remains mandatory either way.
