<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;
use Laravel\Fortify\Features;

/** Validate first-owner input. The setup service performs atomic token authorization. */
final class StoreFirstOwnerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return ! Features::enabled(Features::registration());
    }

    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        return [
            'setup_token' => ['required', 'string', 'alpha_num:ascii', 'size:48'],
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'lowercase'],
            'password' => ['required', 'confirmed', Password::defaults()],
        ];
    }
}
