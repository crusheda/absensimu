<?php

namespace App\Livewire;

use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Livewire\Component;

class Setting extends Component
{
    private const PROFILE_BASE_URL = 'https://simrsmu.com';

    public $user;
    public string $photoUrl = '';
    public string $version = '';

    public function mount(): void
    {
        $this->user = Auth::user();

        // Foto default dari server SIMRSMU
        $this->photoUrl = self::PROFILE_BASE_URL . '/images/user.png';

        if ($this->user) {
            $filename = DB::table('users_foto')
                ->where('user_id', $this->user->id)
                ->whereNull('deleted_at')
                ->orderByDesc('id')
                ->value('filename');

            if ($filename) {
                $filename = preg_replace(
                    '#^public/#',
                    '',
                    ltrim(trim($filename), '/')
                );

                // Hindari storage/storage/
                $filename = preg_replace(
                    '#^storage/#',
                    '',
                    $filename
                );

                $this->photoUrl = self::PROFILE_BASE_URL
                    . '/storage/'
                    . $filename;
            }
        }

        $this->version = config('app.version', '2.0.0');
    }

    public function render()
    {
        return view('livewire.setting.index')
            ->layout('layouts.app', [
                'title' => 'Pengaturan',
            ]);
    }
}
