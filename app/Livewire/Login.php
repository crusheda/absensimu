<?php

namespace App\Livewire;

use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Livewire\Component;

class Login extends Component
{
    public string $name = '';

    public string $password = '';

    public bool $remember = false;

    public function login()
    {
        $validated = $this->validate([
            'name' => 'required|string|max:255',
            'password' => 'required|string|max:255',
            'remember' => 'boolean',
        ], [
            'name.required' => 'Username wajib diisi.',
            'name.string' => 'Format username tidak valid.',
            'name.max' => 'Username maksimal 255 karakter.',
            'password.required' => 'Password wajib diisi.',
            'password.string' => 'Format password tidak valid.',
            'password.max' => 'Password maksimal 255 karakter.',
        ]);

        $throttleKey = Str::lower($validated['name'])
            . '|' . request()->ip();

        if (RateLimiter::tooManyAttempts($throttleKey, 5)) {
            $seconds = RateLimiter::availableIn($throttleKey);

            throw ValidationException::withMessages([
                'name' => "Terlalu banyak percobaan login. Coba lagi dalam {$seconds} detik.",
            ]);
        }

        /*
        |--------------------------------------------------------------------------
        | CEK STATUS AKUN
        |--------------------------------------------------------------------------
        */

        $provider = config(
            'auth.guards.' . Auth::getDefaultDriver() . '.provider'
        );

        $modelClass = config("auth.providers.{$provider}.model");

        if (!$modelClass || !class_exists($modelClass)) {
            throw new \RuntimeException(
                'Model autentikasi tidak ditemukan.'
            );
        }

        $model = new $modelClass();

        $account = DB::connection($model->getConnectionName())
            ->table($model->getTable())
            ->where('name', $validated['name'])
            ->first(['status', 'deleted_at']);

        if (
            $account &&
            (
                (int) $account->status === 1 ||
                !is_null($account->deleted_at)
            )
        ) {
            throw ValidationException::withMessages([
                'name' => 'Akun Anda telah dinonaktifkan. Silakan melakukan konfirmasi kepada bagian SDI.',
            ]);
        }

        /*
        |--------------------------------------------------------------------------
        | AUTENTIKASI
        |--------------------------------------------------------------------------
        */

        $credentials = [
            'name' => $validated['name'],
            'password' => $validated['password'],
        ];

        if (!Auth::attempt($credentials, $this->remember)) {
            RateLimiter::hit($throttleKey, 60);

            throw ValidationException::withMessages([
                'name' => 'Username atau password tidak sesuai.',
            ]);
        }

        RateLimiter::clear($throttleKey);

        request()->session()->regenerate();

        return redirect()->intended(route('dashboard.index'));
    }

    public function render(): View
    {
        return view('livewire.auth.login')
            ->layout('layouts.guest')
            ->title('Masuk E-Absensi');
    }
}
