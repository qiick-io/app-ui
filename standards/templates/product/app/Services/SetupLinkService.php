<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\RoleEnum;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/** Issue and consume one setup credential in the instance database. */
final class SetupLinkService
{
    public function isClosed(): bool
    {
        return User::query()->useWritePdo()->exists()
            || (bool) DB::table('first_run_setup')->useWritePdo()->where('id', 1)->value('is_claimed');
    }

    /** Reissuing rotates the digest. The plaintext exists only in operator output. */
    public function issue(): ?string
    {
        $token = Str::random(48);

        if ($this->isClosed() || DB::table('first_run_setup')->where('id', 1)->where('is_claimed', false)->update([
            'token_hash' => hash('sha256', $token),
            'expires_at' => now()->addHour()->getTimestamp(),
        ]) !== 1) {
            return null;
        }

        return $token;
    }

    /**
     * Claim before creating the user. The conditional write serializes claims on all engines,
     * including SQLite. Any failure to create the account rolls back the claim.
     */
    public function claim(
        #[\SensitiveParameter] string $token,
        string $name,
        string $email,
        #[\SensitiveParameter] string $password,
    ): ?User {
        return DB::transaction(function () use ($token, $name, $email, $password): ?User {
            if (DB::table('first_run_setup')->where('id', 1)->where('is_claimed', false)
                ->where('token_hash', hash('sha256', $token))
                ->where('expires_at', '>', now()->getTimestamp())
                ->update(['is_claimed' => true, 'token_hash' => null, 'expires_at' => 0]) !== 1) {
                return null;
            }

            if (User::query()->useWritePdo()->exists()) {
                return null;
            }

            $user = User::query()->create([
                'name' => $name,
                'email' => $email,
                'password' => Hash::make($password),
            ]);
            $user->markEmailAsVerified();
            $user->assignRole(RoleEnum::SuperAdmin->value);

            return $user;
        }, attempts: 3);
    }
}
