<?php

declare(strict_types=1);

namespace Qiick\ConformanceHarness;

use Illuminate\Database\MySqlConnection;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Builds a deliberately correct minimal fleet schema for GREEN proofs.
 */
final class GreenSchema
{
    public static function migrate(bool $hasPrincipalOrganisationRule = true): void
    {
        Schema::dropAllTables();

        // The users table is the standard's own migration stub, so the stub is proved too.
        (require dirname(__DIR__, 2).'/users/0001_01_01_000000_create_users_table.php')->up();

        Schema::create('organisations', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('name');
            $table->dateTime('created_at');
            $table->dateTime('updated_at');
        });

        Schema::create('organisation_user', function (Blueprint $table): void {
            $table->uuid('organisation_id');
            $table->foreignId('user_id');
            $table->unique(['organisation_id', 'user_id']);
        });

        Schema::create('user_identities', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->index()->constrained('users')->cascadeOnDelete();

            // F8: binary NO PAD on the MySQL family, so UNIQUE(issuer, subject) is case- and
            // trailing-space-exact like PostgreSQL and SQLite (utf8mb4_bin is PAD SPACE).
            $connection = Schema::getConnection();
            $caseExactCollation = $connection instanceof MySqlConnection
                ? ($connection->isMaria() ? 'utf8mb4_nopad_bin' : 'utf8mb4_0900_bin')
                : null;
            $table->string('issuer')->collation($caseExactCollation);
            $table->string('subject')->collation($caseExactCollation);

            $table->dateTime('created_at');

            $table->dateTime('updated_at');
            $table->unique(['issuer', 'subject']);
        });

        Schema::create('roles', function (Blueprint $table): void {
            $table->id();
            $table->string('name');
            $table->string('guard_name');
            $table->uuid('organisation_id')->nullable();
            $table->dateTime('created_at');
            $table->dateTime('updated_at');
            // Spatie teams-on shape: unique per organisation + name + guard.
            $table->unique(['organisation_id', 'name', 'guard_name']);
        });

        Schema::create('permissions', function (Blueprint $table): void {
            $table->id();
            $table->string('name');
            $table->string('guard_name');
            $table->dateTime('created_at');
            $table->dateTime('updated_at');
            $table->unique(['name', 'guard_name']);
        });

        Schema::create('model_has_roles', function (Blueprint $table): void {
            $table->unsignedBigInteger('role_id');
            $table->string('model_type');
            $table->unsignedBigInteger('model_id');
            $table->uuid('organisation_id')->nullable();
        });

        Schema::create('model_has_permissions', function (Blueprint $table): void {
            $table->unsignedBigInteger('permission_id');
            $table->string('model_type');
            $table->unsignedBigInteger('model_id');
            $table->uuid('organisation_id')->nullable();
        });

        Schema::create('role_has_permissions', function (Blueprint $table): void {
            $table->unsignedBigInteger('permission_id');
            $table->unsignedBigInteger('role_id');
        });

        // laravel-access package shape (§2.4–2.6 + AC17): public_id / metadata /
        // expires_at, nullable organisation_id, is_instance, XOR constraint.
        Schema::create('user_groups', function (Blueprint $table): void {
            $table->id();
            $table->uuid('public_id')->unique();
            $table->string('name')->unique();
            $table->text('description')->nullable();
            $table->json('metadata')->nullable();
            $table->uuid('organisation_id')->nullable()->index();
            $table->boolean('is_instance')->default(false);
            $table->dateTime('created_at');
            $table->dateTime('updated_at');
            $table->softDeletesDatetime();
        });

        self::addUserGroupsInstanceOrganisationXorConstraint();

        Schema::create('user_group_user', function (Blueprint $table): void {
            $table->foreignId('user_group_id');
            $table->foreignId('user_id')->index();
            $table->dateTime('expires_at')->nullable()->index();
            $table->dateTime('created_at');
            $table->dateTime('updated_at');
            $table->unique(['user_group_id', 'user_id']);
        });

        Schema::create('user_group_role', function (Blueprint $table): void {
            $table->foreignId('user_group_id');
            $table->foreignId('role_id')->index();
            $table->dateTime('created_at');
            $table->dateTime('updated_at');
            $table->unique(['user_group_id', 'role_id']);
        });

        Schema::create('principals', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('type');
            // nullOnDelete: the principal row stays for audit (core-hardening).
            $table->foreignId('user_id')->nullable()->unique()->constrained('users')->nullOnDelete();
            $table->uuid('organisation_id')->nullable();
            $table->string('name')->nullable();
            $table->dateTime('deactivated_at')->nullable();
            $table->dateTime('created_at');
            $table->dateTime('updated_at');
        });

        if ($hasPrincipalOrganisationRule) {
            self::addPrincipalOrganisationRule();
        }

        Schema::create('api_keys', function (Blueprint $table): void {
            $table->id();
            $table->uuid('public_id')->unique();
            $table->string('key_prefix', 32);
            $table->string('key_hash', 255)->unique();
            $table->uuid('owner_principal_id')->index();
            $table->foreign('owner_principal_id')->references('id')->on('principals')->restrictOnDelete();
            $table->foreignId('created_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->json('scopes');
            $table->json('ip_allowlist')->nullable();
            $table->unsignedInteger('rate_limit_per_minute')->nullable();
            $table->dateTime('expires_at')->nullable();
            $table->string('previous_key_hash', 255)->nullable();
            $table->dateTime('previous_key_valid_until')->nullable();
            $table->dateTime('last_used_at')->nullable();
            $table->string('last_used_ip')->nullable();
            $table->dateTime('revoked_at')->nullable();
            $table->dateTime('created_at');
            $table->dateTime('updated_at');
        });

        Schema::create('activity_log', function (Blueprint $table): void {
            $table->id();
            $table->string('log_name')->nullable();
            $table->text('description');
            $table->string('subject_type')->nullable();
            $table->string('subject_id', 64)->nullable();
            $table->string('causer_type')->nullable();
            $table->string('causer_id', 64)->nullable();
            $table->uuid('organisation_id')->nullable()->index();
            $table->json('properties')->nullable();
            $table->dateTime('created_at');
            $table->dateTime('updated_at');
        });

        Schema::create('settings', function (Blueprint $table): void {
            $table->id();
            // Widths stay under MySQL's utf8mb4 unique-key byte limit.
            $table->string('scope', 32);
            $table->string('scope_id', 36);
            $table->string('group', 64);
            $table->string('key', 128);
            $table->text('value')->nullable();
            $table->dateTime('created_at');
            $table->dateTime('updated_at');
            $table->unique(['scope', 'scope_id', 'group', 'key']);
            $table->index(['scope', 'scope_id', 'group']);
        });

        Schema::create('sessions', function (Blueprint $table): void {
            $table->string('id')->primary();
            $table->foreignId('user_id')->nullable();
            $table->text('payload');
            $table->integer('last_activity');
        });

        Schema::create('notifications', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('type');
            $table->morphs('notifiable');
            $table->text('data');
            $table->dateTime('read_at')->nullable();
            $table->dateTime('created_at');
            $table->dateTime('updated_at');
        });

        Schema::create('passkeys', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('authenticatable_id');
            $table->string('name');
            $table->text('credential_id');
            $table->text('public_key');
            $table->dateTime('created_at');
            $table->dateTime('updated_at');
        });
    }

    /** Mirror Access's organisation rule for a product with one instance principal type. */
    private static function addPrincipalOrganisationRule(): void
    {
        if (Schema::getConnection()->getDriverName() === 'sqlite') {
            foreach (['INSERT', 'UPDATE'] as $event) {
                DB::statement("CREATE TRIGGER principals_organisation_rule_{$event}
                    BEFORE {$event} ON principals FOR EACH ROW
                    WHEN NOT ((NEW.type = 'instance_service' AND NEW.organisation_id IS NULL)
                        OR (NEW.type <> 'instance_service' AND NEW.organisation_id IS NOT NULL))
                    BEGIN SELECT RAISE(ABORT, 'principal organisation rule violated'); END");
            }

            return;
        }

        DB::statement("ALTER TABLE principals ADD CONSTRAINT principals_organisation_rule
            CHECK ((type = 'instance_service' AND organisation_id IS NULL)
                OR (type <> 'instance_service' AND organisation_id IS NOT NULL))");
    }

    /**
     * Mirrors qiick/laravel-access create_user_groups: is_instance=true only with
     * organisation_id NULL (SQLite triggers; CHECK on MySQL / MariaDB / PostgreSQL).
     */
    public static function addUserGroupsInstanceOrganisationXorConstraint(): void
    {
        $driver = Schema::getConnection()->getDriverName();

        if ($driver === 'sqlite') {
            DB::statement(
                'CREATE TRIGGER user_groups_instance_org_xor_insert
                 BEFORE INSERT ON user_groups
                 FOR EACH ROW
                 WHEN NEW.is_instance = 1 AND NEW.organisation_id IS NOT NULL
                 BEGIN
                     SELECT RAISE(ABORT, \'is_instance requires null organisation_id\');
                 END',
            );
            DB::statement(
                'CREATE TRIGGER user_groups_instance_org_xor_update
                 BEFORE UPDATE ON user_groups
                 FOR EACH ROW
                 WHEN NEW.is_instance = 1 AND NEW.organisation_id IS NOT NULL
                 BEGIN
                     SELECT RAISE(ABORT, \'is_instance requires null organisation_id\');
                 END',
            );

            return;
        }

        $expression = in_array($driver, ['mysql', 'mariadb'], true)
            ? '(is_instance = 0 OR organisation_id IS NULL)'
            : '(is_instance = false OR organisation_id IS NULL)';

        DB::statement(
            "ALTER TABLE user_groups ADD CONSTRAINT user_groups_instance_org_xor CHECK {$expression}",
        );
    }
}
