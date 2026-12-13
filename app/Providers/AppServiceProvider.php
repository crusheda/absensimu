<?php

namespace App\Providers;

use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\View;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        View::composer('layouts.app', function ($view) {

            $user = Auth::user();

            // Foto default
            $photoUrl = 'https://simrsmu.com/images/user.png';

            if ($user) {

                $filename = DB::table('users_foto')
                    ->where('user_id', $user->id)
                    ->whereNull('deleted_at')
                    ->orderByDesc('id')
                    ->value('filename');

                if ($filename) {

                    $filename = trim($filename);

                    // Hilangkan prefix public/
                    $filename = preg_replace(
                        '#^public/#',
                        '',
                        ltrim($filename, '/')
                    );

                    // Hilangkan prefix storage/ jika sudah ada
                    $filename = preg_replace(
                        '#^storage/#',
                        '',
                        $filename
                    );

                    // Gunakan domain utama SIMRSMU
                    $photoUrl = 'https://simrsmu.com/storage/' . $filename;
                }
            }

            $view->with('photoUrl', $photoUrl);
        });
    }
}
