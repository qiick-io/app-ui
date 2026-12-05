<?php

declare(strict_types=1);

namespace App\Enums;

/** Add each product permission here before granting it or publishing it to the UI. */
enum PermissionEnum: string
{
    case CanShowUsers = 'can-show-users';
    case CanEditUsers = 'can-edit-users';
}
