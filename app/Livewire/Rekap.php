<?php

namespace App\Livewire;

use App\Models\absensi as Absensi;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Auth;
use Livewire\Component;

class Rekap extends Component
{
    public string $filter = '1';

    public function mount(): void
    {
        $this->filter = '1';
    }

    public function updatedFilter(): void
    {
        if (!in_array($this->filter, ['1', '2', '3', '4', '5', '6', '7'], true)) {
            $this->filter = '1';
        }
    }

    protected function baseQuery(): Builder
    {
        return Absensi::query()
            ->where('pegawai_id', Auth::id());
    }

    protected function dateRange(): array
    {
        $now = Carbon::now();

        return match ($this->filter) {
            '1' => [
                $now->copy()->subWeek(),
                $now->copy(),
            ],

            '2' => [
                $now->copy()->subDays(14),
                $now->copy(),
            ],

            '3' => [
                $now->copy()->subMonths(2)->day(21)->startOfDay(),
                $now->copy()->subMonth()->day(20)->endOfDay(),
            ],

            '4' => [
                $now->copy()->subMonth()->day(21)->startOfDay(),
                $now->copy()->day(20)->endOfDay(),
            ],

            '5' => [
                $now->copy()->day(20)->endOfDay(),
                $now->copy(),
            ],

            '6' => $this->threeMonthRange($now),

            '7' => [
                $now->copy()->startOfYear(),
                $now->copy()->endOfYear(),
            ],

            default => [
                $now->copy()->subWeek(),
                $now->copy(),
            ],
        };
    }

    protected function threeMonthRange(Carbon $now): array
    {
        if ($now->day < 21) {
            $endDate = $now->copy()->day(20);
        } else {
            $endDate = $now->copy()->addMonth()->day(20);
        }

        $startDate = $endDate->copy()
            ->subMonths(3)
            ->addDay();

        return [$startDate, $endDate];
    }

    protected function countAttendance(
        Carbon $startDate,
        Carbon $endDate,
        int $jenis,
        ?int $terlambat = null,
        ?bool $hasCheckout = null
    ): int {
        $query = $this->baseQuery()
            ->whereBetween('tgl_in', [$startDate, $endDate])
            ->where('jenis', $jenis);

        if ($terlambat !== null) {
            $query->where('terlambat', $terlambat);
        }

        if ($hasCheckout === true) {
            $query->whereNotNull('tgl_out');
        } elseif ($hasCheckout === false) {
            $query->whereNull('tgl_out');
        }

        return $query->count();
    }

    protected function getFilteredData(): array
    {
        [$startDate, $endDate] = $this->dateRange();

        // Daftar absensi tetap hanya mengambil data yang belum dihapus.
        $show = $this->baseQuery()
            ->whereBetween('tgl_in', [$startDate, $endDate])
            ->whereNull('deleted_at')
            ->orderByDesc('tgl_in')
            ->get();

        // Mengikuti aturan hitung controller lama.
        // Beberapa filter lama memang tidak menggunakan deleted_at
        // pada query perhitungan statistik.
        $tepatWaktu = $this->countAttendance(
            $startDate,
            $endDate,
            1,
            0,
            true
        );

        $terlambat = $this->countAttendance(
            $startDate,
            $endDate,
            1,
            1,
            true
        );

        $absenOne = $this->countAttendance(
            $startDate,
            $endDate,
            1,
            null,
            false
        );

        return [
            'show' => $show,
            'tepatWaktu' => $tepatWaktu,
            'terlambat' => $terlambat,
            'absenOne' => $absenOne,
            'startDate' => $startDate,
            'endDate' => $endDate,
        ];
    }

    protected function getSummary(): array
    {
        $now = Carbon::now();

        return [
            'total' => $this->baseQuery()
                ->whereYear('tgl_in', $now->year)
                ->where('jenis', 1)
                ->whereNull('deleted_at')
                ->count(),

            'thisMonth' => $this->baseQuery()
                ->whereMonth('tgl_in', $now->month)
                ->whereYear('tgl_in', $now->year)
                ->where('jenis', 1)
                ->whereNull('deleted_at')
                ->count(),
        ];
    }

    protected function getChartData(): array
    {
        $now = Carbon::now();

        if ($now->day > 20) {
            $a = 2;
            $b = 0;
        } else {
            $a = 3;
            $b = 1;
        }

        $labels = [];
        $dataPerMonth = [];

        for ($i = $a; $i >= $b; $i--) {
            $startDate = $now->copy()
                ->subMonths($i)
                ->day(21)
                ->startOfDay();

            $endDate = $now->copy()
                ->subMonths($i)
                ->addMonth()
                ->day(20)
                ->endOfDay();

            $labels[] = $startDate->translatedFormat('d M y')
                . ' - '
                . $endDate->translatedFormat('d M y');

            $base = fn () => $this->baseQuery()
                ->whereBetween('tgl_in', [$startDate, $endDate])
                ->whereNull('deleted_at');

            $dataPerMonth[] = [
                'bulan' => $startDate->format('Y-m'),

                'data1' => $base()
                    ->where('jenis', 1)
                    ->where('terlambat', 0)
                    ->whereNotNull('tgl_out')
                    ->count(),

                'data2' => $base()
                    ->where('jenis', 1)
                    ->where('terlambat', 1)
                    ->whereNotNull('tgl_out')
                    ->count(),

                'data3' => $base()
                    ->where('jenis', 1)
                    ->whereNull('tgl_out')
                    ->count(),

                'data4' => $base()
                    ->where('jenis', 3)
                    ->count(),
            ];
        }

        return [
            'labels' => $labels,
            'dataPerMonth' => $dataPerMonth,
        ];
    }

    protected function getFilterOptions(): array
    {
        $now = Carbon::now();

        $options = [
            '1' => '1 Minggu Terakhir',
            '2' => '2 Minggu Terakhir',
            '3' => '21 ' . $now->copy()->subMonths(2)->translatedFormat('F Y')
                . ' - 20 ' . $now->copy()->subMonth()->translatedFormat('F Y'),
            '4' => '21 ' . $now->copy()->subMonth()->translatedFormat('F Y')
                . ' - 20 ' . $now->translatedFormat('F Y'),
        ];

        if ($now->day > 20) {
            $options['5'] = '21 ' . $now->translatedFormat('F Y') . ' - Saat ini';
        }

        $options['6'] = '3 Bulan Terakhir';
        $options['7'] = 'Tahun ' . $now->year;

        return $options;
    }

    public function render()
    {
        return view('livewire.rekap.index', [
            'summary' => $this->getSummary(),
            'chart' => $this->getChartData(),
            'result' => $this->getFilteredData(),
            'filterOptions' => $this->getFilterOptions(),
        ])->layout('layouts.app', [
            'title' => 'Rekap Absensi',
        ]);
    }
}
