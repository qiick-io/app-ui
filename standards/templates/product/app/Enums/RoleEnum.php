<?php

declare(strict_types=1);

namespace App\Enums;

/** Stable slugs for the instance roles created by the permission sync. */
enum RoleEnum: string
{
    case SuperAdmin = 'super-admin';
    case Admin = 'admin';
    case Reader = 'reader';
}
