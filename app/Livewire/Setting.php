<?php

namespace App\Livewire;

use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Livewire\Component;

class Setting extends Component
{
    public $user;
    public string $photoUrl = '';
    public string $version = '';

    public function mount(): void
    {
        $this->user = Auth::user();

        $this->photoUrl = asset('images/user.png');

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

                $this->photoUrl = str_starts_with($filename, 'storage/')
                    ? asset($filename)
                    : asset('storage/' . $filename);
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
