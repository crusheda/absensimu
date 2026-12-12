<?php

namespace App\Livewire;

use App\Models\absensi as Absensi;
use Livewire\Component;

class RekapDetail extends Component
{
    public Absensi $record;

    public function mount(int $id): void
    {
        // Mengikuti perilaku controller lama:
        // data dicari berdasarkan ID, tanpa tambahan filter pegawai_id.
        $this->record = Absensi::query()
            ->where('id', $id)
            ->firstOrFail();
    }

    public function render()
    {
        return view('livewire.rekap.detail', [
            'record' => $this->record,
        ])->layout('layouts.app', [
            'title' => 'Detail Absensi',
        ]);
    }
}
