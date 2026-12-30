<?php

declare(strict_types=1);

namespace Qiick\ConformanceHarness;

use App\Traits\NormalisesUserEmailTrait;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/**
 * A product user model with a factory, for the fixture-user proofs (C3, C78):
 * the runner must create its users row through this factory, which knows the
 * product's extra NOT NULL columns, and the model normalises email (C78).
 */
final class FixtureUser extends Model
{
    /** @use HasFactory<FixtureUserFactory> */
    use HasFactory;
    use NormalisesUserEmailTrait;

    protected $table = 'users';

    protected $guarded = [];

    protected static function newFactory(): FixtureUserFactory
    {
        return FixtureUserFactory::new();
    }
}
