<?php

namespace App\Livewire;

use App\Models\absensi as Absensi;
use Illuminate\Support\Facades\Http;
use Livewire\Component;
use Symfony\Component\HttpFoundation\Response;

class RekapDetail extends Component
{
    public Absensi $record;

    private const STORAGE_BASE_URL = 'https://absensi.simrsmu.com';

    public function mount(int $id): void
    {
        // Mengikuti perilaku controller lama:
        // data dicari berdasarkan ID, tanpa tambahan filter pegawai_id.
        $this->record = Absensi::query()
            ->where('id', $id)
            ->firstOrFail();
    }

    /**
     * Menampilkan foto bukti absensi dari server SIMRSMU.
     *
     * 0 = Foto pulang
     * 1 = Foto berangkat
     */
    public function foto(int $id, int $status): Response
    {
        abort_unless(in_array($status, [0, 1], true), 404);

        $absensi = Absensi::query()
            ->where('id', $id)
            ->firstOrFail();

        $relativePath = $status === 0
            ? $absensi->path_out
            : $absensi->path_in;

        if (empty($relativePath)) {
            abort_unless($status === 0, 404);

            $url = self::STORAGE_BASE_URL . '/images/noimg.jpg';
        } else {
            $relativePath = preg_replace(
                '#^(public/|storage/)+#',
                '',
                ltrim(trim($relativePath), '/')
            );

            $url = self::STORAGE_BASE_URL
                . '/storage/'
                . $relativePath;
        }

        $response = Http::timeout(20)
            ->withOptions([
                'allow_redirects' => true,
            ])
            ->get($url);

        abort_unless($response->successful(), 404);

        return response($response->body(), 200, [
            'Content-Type' => $response->header('Content-Type') ?: 'image/jpeg',
            'Cache-Control' => 'private, max-age=3600',
        ]);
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
