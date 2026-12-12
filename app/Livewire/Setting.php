<?php

namespace App\Livewire;

use Livewire\Component;

class Setting extends Component
{
    public function render()
    {
        return view('livewire.setting.index', [
            'user' => auth()->user(),
            'version' => env('APP_VERSION', '2.0.0'),
        ])->layout('layouts.app', [
            'title' => 'Pengaturan',
        ]);
    }
}
