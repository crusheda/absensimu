<?php

namespace App\Livewire;

use App\Http\Controllers\Absensi\AbsenController;
use App\Models\profil_rs;
use Illuminate\Support\Facades\Auth;
use Livewire\Component;

class Absensi extends Component
{
    public function render()
    {
        $user = Auth::user();
        $profil = profil_rs::query()->first();

        return view('livewire.absensi.index', [
            'user' => $user,
            'officeLatitude' => (float) ($profil->coord_lat ?? 0),
            'officeLongitude' => (float) ($profil->coord_long ?? 0),
            'canOncall' => (bool) $user->getPermission('absensi_oncall'),
        ])->layout('layouts.app', [
            'title' => 'Perekaman Absensi',
        ]);
    }
}
