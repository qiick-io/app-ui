<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('first_run_setup')) {
            Schema::create('first_run_setup', function (Blueprint $table): void {
                $table->unsignedTinyInteger('id')->primary();
                $table->string('token_hash', 64)->nullable();
                $table->unsignedBigInteger('expires_at')->default(0);
                $table->boolean('is_claimed')->default(false);
            });
        }

        // The DDL can commit before the singleton row is created. A retry preserves an existing claim.
        DB::table('first_run_setup')->upsert([['id' => 1]], ['id'], ['id']);
    }

    public function down(): void
    {
        Schema::dropIfExists('first_run_setup');
    }
};
