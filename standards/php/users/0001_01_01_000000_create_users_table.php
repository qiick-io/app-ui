<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The fleet users table (qiick users standard, `.qiick/standards/users.md`).
 *
 * A starting point a product copies once into its own `create_users_table`
 * migration and then owns: product-only columns (preferences, LDAP links) go
 * between the standard ones. The conformance checks C1, C78 and C79 prove the
 * migrated shape on every engine, so a copy that drifts goes red in CI.
 */
return new class extends Migration
{
    public function up(): void
    {
        $driver = DB::connection()->getDriverName();

        Schema::create('users', function (Blueprint $table) use ($driver): void {
            $table->id();
            // Public id (UUID) for everything that leaves the database; the bigint stays internal.
            $table->uuid('public_id')->unique();
            $table->boolean('is_active')->default(true);
            $table->string('first_name');
            $table->string('last_name')->nullable();
            // Stored lower-case and trimmed (NormalisesUserEmailTrait) and unique case-insensitively:
            // MySQL and MariaDB through the connection's `_ci` collation, SQLite through NOCASE
            // (a column collation survives the table rebuilds of a later `->change()`, an
            // expression index does not), PostgreSQL through the lower(email) index below.
            $emailColumn = $table->string('email')->unique();

            if ($driver === 'sqlite') {
                $emailColumn->collation('nocase');
            }
            $table->string('username')->nullable()->unique();
            $table->dateTime('email_verified_at')->nullable();
            // Null for accounts that only sign in through SSO or a directory bind.
            $table->string('password')->nullable();
            $table->text('two_factor_secret')->nullable();
            $table->text('two_factor_recovery_codes')->nullable();
            $table->dateTime('two_factor_confirmed_at')->nullable();
            $table->string('locale')->default('en');
            $table->string('timezone')->default('UTC');
            $table->dateTime('last_login_at')->nullable();
            $table->string('last_login_ip', 45)->nullable();
            $table->rememberToken();
            // dateTime, never MySQL TIMESTAMP (2038, session time zone): F8.
            $table->dateTime('created_at');
            $table->dateTime('updated_at');
            $table->softDeletesDatetime();
        });

        if ($driver === 'pgsql') {
            DB::statement('CREATE UNIQUE INDEX users_email_lower_unique ON users (lower(email))');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('users');
    }
};
