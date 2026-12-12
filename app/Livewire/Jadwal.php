<?php

namespace App\Livewire;

use Livewire\Component;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;
use Throwable;

class Jadwal extends Component
{
    public int $bulan;
    public int $tahun;

    public string $search = '';

    protected array $bulanNama = [
        1 => 'Januari',
        2 => 'Februari',
        3 => 'Maret',
        4 => 'April',
        5 => 'Mei',
        6 => 'Juni',
        7 => 'Juli',
        8 => 'Agustus',
        9 => 'September',
        10 => 'Oktober',
        11 => 'November',
        12 => 'Desember',
    ];

    public function mount(): void
    {
        $this->bulan = (int) now('Asia/Jakarta')->month;
        $this->tahun = (int) now('Asia/Jakarta')->year;
    }

    public function updatedBulan(): void
    {
        $this->validateFilter();
    }

    public function updatedTahun(): void
    {
        $this->validateFilter();
    }

    protected function validateFilter(): void
    {
        $this->bulan = max(1, min(12, (int) $this->bulan));
        $this->tahun = max(2020, min(2100, (int) $this->tahun));
    }

    protected function formatTanggal($datetime): string
    {
        if (!$datetime) {
            return '-';
        }

        try {
            return Carbon::parse($datetime)
                ->setTimezone('Asia/Jakarta')
                ->locale('id')
                ->translatedFormat('j F Y H.i') . ' WIB';
        } catch (Throwable $e) {
            return '-';
        }
    }

    protected function warnaValid(?string $warna, string $default = '#64748b'): string
    {
        if ($warna && preg_match('/^#[0-9a-fA-F]{3,8}$/', $warna)) {
            return $warna;
        }

        return $default;
    }

    protected function buildSchedule(): array
    {
        $userId = auth()->id();

        $jsonUserId = (string) $userId;

        $empty = [
            'found' => false,
            'unit' => null,
            'bulanLabel' => $this->bulanNama[$this->bulan] ?? '',
            'totalDay' => 0,
            'days' => [],
            'details' => [],
            'shifts' => [],
            'flow' => [],
            'stats' => [
                'pegawai' => 0,
                'penugasan' => 0,
                'hari' => 0,
            ],
        ];

        if (!$userId) {
            return $empty;
        }

        /*
         * HEADER JADWAL
         * Mencari jadwal unit berdasarkan staf JSON
         * yang memuat ID pengguna login.
         */
        $show = DB::table('kepegawaian_jadwal as kj')
            ->leftJoin('users as admin', 'admin.id', '=', 'kj.pegawai_id')
            ->leftJoin('users as verifikator', 'verifikator.id', '=', 'kj.verif')
            ->leftJoin('users as validator', 'validator.id', '=', 'kj.valid')
            ->select(
                'kj.*',
                'admin.nama as nama_admin',
                'verifikator.nama as nama_verif',
                'validator.nama as nama_valid'
            )
            ->where('kj.bulan', $this->bulan)
            ->where('kj.tahun', $this->tahun)
            ->whereJsonContains('kj.staf', $jsonUserId)
            ->whereNull('kj.deleted_at')
            ->orderByDesc('kj.updated_at')
            ->first();

        if (!$show) {
            return $empty;
        }

        /*
         * DETAIL JADWAL SELURUH PEGAWAI
         */
        $details = DB::table('kepegawaian_jadwal_detail as d')
            ->leftJoin('referensi_jadwal_users_jabatan as j', function ($join) {
                $join->on('j.id_staf', '=', 'd.pegawai_id')
                    ->whereNull('j.deleted_at');
            })
            ->select(
                'd.*',
                'j.jabatan as nama_jabatan',
                'j.urutan'
            )
            ->where('d.id_jadwal', $show->id)
            ->whereNull('d.deleted_at')
            ->orderByRaw('COALESCE(j.urutan, 999999) ASC')
            ->orderBy('d.pegawai_nama')
            ->get();

        /*
         * REFERENSI SHIFT UNIT
         */
        $shiftData = DB::table('referensi_jadwal_shift as s')
            ->join('referensi_jadwal_users as ru', function ($join) {
                $join->on('ru.pegawai_id', '=', 's.pegawai_id')
                    ->whereNull('ru.deleted_at');
            })
            ->select(
                's.singkat',
                's.shift',
                's.berangkat',
                's.pulang'
            )
            ->whereJsonContains('ru.staf', $jsonUserId)
            ->whereNull('s.deleted_at')
            ->distinct()
            ->orderBy('s.singkat')
            ->get();

        /*
         * UNIT PEGAWAI
         */
        $unit = DB::table('referensi_jadwal_users')
            ->whereJsonContains('staf', $jsonUserId)
            ->whereNull('deleted_at')
            ->value('unit');

        /*
         * KALENDER BULAN
         */
        $firstDay = Carbon::create(
            $this->tahun,
            $this->bulan,
            1,
            0,
            0,
            0,
            'Asia/Jakarta'
        );

        $totalDay = $firstDay->daysInMonth;
        $days = [];

        for ($i = 1; $i <= $totalDay; $i++) {
            $date = $firstDay->copy()->day($i);

            $days[] = [
                'number' => $i,
                'label' => str_pad($i, 2, '0', STR_PAD_LEFT),
                'dayName' => $date->locale('id')->translatedFormat('D'),
                'isSunday' => $date->dayOfWeek === Carbon::SUNDAY,
            ];
        }

        /*
         * LEGENDA SHIFT DINAMIS
         */
        $shifts = [];

        foreach ($shiftData as $shift) {
            $jamMasuk = $shift->berangkat
                ? Carbon::parse($shift->berangkat)->format('H:i')
                : '--:--';

            $jamPulang = $shift->pulang
                ? Carbon::parse($shift->pulang)->format('H:i')
                : '--:--';

            $lewatHari = false;

            if ($shift->berangkat && $shift->pulang) {
                $lewatHari = Carbon::parse($shift->pulang)
                    ->lessThanOrEqualTo(Carbon::parse($shift->berangkat));
            }

            $shifts[] = [
                'kode' => $shift->singkat,
                'nama' => $shift->shift,
                'jam' => $jamMasuk . ' - ' . $jamPulang,
                'warna' => $lewatHari ? '#2196F3' : '#16A36A',
            ];
        }

        /*
         * SHIFT KHUSUS
         */
        $specialShifts = [
            ['kode' => 'L', 'nama' => 'Libur', 'warna' => '#94a3b8'],
            ['kode' => 'C', 'nama' => 'Cuti Tahunan', 'warna' => '#F59E0B'],
            ['kode' => 'CM', 'nama' => 'Cuti Melahirkan', 'warna' => '#EC4899'],
            ['kode' => 'CD', 'nama' => 'Cuti Diluar Tanggungan', 'warna' => '#EF4444'],
            ['kode' => 'CU', 'nama' => 'Cuti Umroh', 'warna' => '#14B8A6'],
            ['kode' => 'CH', 'nama' => 'Cuti Haji', 'warna' => '#6366F1'],
        ];

        foreach ($specialShifts as $special) {
            $shifts[] = [
                'kode' => $special['kode'],
                'nama' => $special['nama'],
                'jam' => '',
                'warna' => $special['warna'],
            ];
        }

        /*
         * NORMALISASI DETAIL DAN FILTER PENCARIAN
         */
        $detailRows = [];

        foreach ($details as $detail) {
            $row = (array) $detail;

            $row['nama_jabatan'] = $detail->nama_jabatan ?? '';
            $row['warna'] = $this->warnaValid(
                $detail->color ?? null
            );

            $row['jadwal_harian'] = [];

            for ($i = 1; $i <= $totalDay; $i++) {
                $field = 'tgl' . $i;
                $row['jadwal_harian'][$i] = $detail->{$field} ?? '';
            }

            $detailRows[] = $row;
        }

        if (trim($this->search) !== '') {
            $keyword = mb_strtolower(trim($this->search));

            $detailRows = array_values(array_filter(
                $detailRows,
                function ($row) use ($keyword) {
                    return str_contains(
                        mb_strtolower($row['pegawai_nama'] ?? ''),
                        $keyword
                    ) || str_contains(
                        mb_strtolower($row['nama_jabatan'] ?? ''),
                        $keyword
                    );
                }
            ));
        }

        /*
         * DAFTAR STAF DARI JSON HEADER
         */
        $staffIds = json_decode($show->staf ?? '[]', true) ?: [];

        $staffUsers = DB::table('users')
            ->select('id', 'nama', 'name')
            ->whereIn('id', $staffIds)
            ->whereNull('deleted_at')
            ->get()
            ->keyBy('id');

        $staffPositions = DB::table('referensi_jadwal_users_jabatan as j')
            ->join('referensi_jadwal_users as ru', function ($join) {
                $join->on('ru.pegawai_id', '=', 'j.pegawai_id')
                    ->whereNull('ru.deleted_at');
            })
            ->select('j.id_staf', 'j.jabatan')
            ->whereJsonContains('ru.staf', $jsonUserId)
            ->whereIn('j.id_staf', $staffIds)
            ->whereNull('j.deleted_at')
            ->get()
            ->keyBy('id_staf');

        $staffList = [];

        foreach ($staffIds as $id) {
            $staffUser = $staffUsers->get($id);

            if (!$staffUser) {
                continue;
            }

            $position = $staffPositions->get($id);

            $staffList[] = [
                'nama' => $staffUser->nama ?? $staffUser->name ?? '-',
                'jabatan' => $position->jabatan ?? '',
            ];
        }

        /*
         * FLOW JADWAL
         */
        $flow = [
            [
                'label' => 'Admin Jadwal',
                'value' => $show->nama_admin ?? '-',
            ],
            [
                'label' => 'Tanggal Dibuat',
                'value' => $this->formatTanggal($show->created_at ?? null),
            ],
            [
                'label' => 'Verifikator',
                'value' => $show->nama_verif ?? '-',
            ],
            [
                'label' => 'Tanggal Verifikasi',
                'value' => $this->formatTanggal($show->tgl_verif ?? null),
            ],
            [
                'label' => 'Validator',
                'value' => $show->nama_valid ?? '-',
            ],
            [
                'label' => 'Tanggal Validasi',
                'value' => $this->formatTanggal($show->tgl_valid ?? null),
            ],
        ];

        /*
         * STATISTIK
         */
        $assignmentCount = 0;

        foreach ($detailRows as $row) {
            for ($i = 1; $i <= $totalDay; $i++) {
                if (trim((string) ($row['jadwal_harian'][$i] ?? '')) !== '') {
                    $assignmentCount++;
                }
            }
        }

        return [
            'found' => true,
            'unit' => $unit,
            'bulanLabel' => $this->bulanNama[$this->bulan],
            'totalDay' => $totalDay,
            'days' => $days,
            'details' => $detailRows,
            'shifts' => $shifts,
            'flow' => $flow,
            'staffList' => $staffList,
            'stats' => [
                'pegawai' => $details->count(),
                'penugasan' => $assignmentCount,
                'hari' => $totalDay,
            ],
        ];
    }

    public function resetFilter(): void
    {
        $this->bulan = (int) now('Asia/Jakarta')->month;
        $this->tahun = (int) now('Asia/Jakarta')->year;
        $this->search = '';
    }

    public function render()
    {
        $data = $this->buildSchedule();

        return view('livewire.jadwal.index', [
            'data' => $data,
            'tahunOptions' => range(
                now('Asia/Jakarta')->year - 2,
                now('Asia/Jakarta')->year + 1
            ),
        ])->layout('layouts.app', [
            'title' => 'Jadwal Dinas',
        ]);
    }
}
