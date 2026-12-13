<?php

namespace App\Livewire;

use App\Models\jadwal;
use App\Models\jadwal_detail;
use App\Models\ref_shift;
use App\Models\users_foto;
use App\Models\users_status;
use Carbon\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Livewire\Component;

class Dashboard extends Component
{
    public string $employeeName = '';
    public ?string $photoUrl = null;
    public ?string $employeeStatus = null;

    public string $todayDate = '';
    public string $monthLabel = '';
    public string $dayNumber = '';

    public ?string $shiftName = null;
    public ?string $shiftTime = null;
    public string $shiftDescription = 'Jadwal belum tersedia';

    public array $stats = [
        'hadir' => 0,
        'absenOne' => 0,
        'terlambat' => 0,
        'ijin' => 0,
    ];

    public array $schedule = [];

    public function mount(): void
    {
        $this->loadDashboard();
    }

    protected function loadDashboard(): void
    {
        $user = Auth::user();

        abort_unless($user, 401);

        $userId = $user->id;
        $now = Carbon::now();

        $month = $now->format('m');
        $year = $now->format('Y');
        $day = $now->day;
        $columnDay = 'tgl' . $day;

        $this->employeeName = $user->nama ?? $user->name ?? 'Pegawai';
        $this->todayDate = $now->translatedFormat('l, d F Y');
        $this->monthLabel = $now->translatedFormat('F Y');
        $this->dayNumber = (string) $day;

        /*
        |--------------------------------------------------------------------------
        | Foto Profil
        |--------------------------------------------------------------------------
        */

        $fotoProfil = users_foto::where('user_id', $userId)
            ->whereNull('deleted_at')
            ->orderByDesc('id')
            ->first();

        $profileBaseUrl = 'https://simrsmu.com';

        if ($fotoProfil && $fotoProfil->filename) {
            $filename = preg_replace(
                '#^(public/|storage/)+#',
                '',
                ltrim(trim($fotoProfil->filename), '/')
            );

            $this->photoUrl = $profileBaseUrl . '/storage/' . $filename;
        } else {
            $this->photoUrl = $profileBaseUrl . '/images/user.png';
        }

        /*
        |--------------------------------------------------------------------------
        | Status Pegawai
        |--------------------------------------------------------------------------
        */

        $statusPegawai = users_status::join(
            'referensi',
            'referensi.id',
            '=',
            'users_status.ref_id'
        )
            ->select('referensi.deskripsi AS nama_status')
            ->where('users_status.pegawai_id', $userId)
            ->where('users_status.status', 1)
            ->whereNull('users_status.deleted_at')
            ->where('referensi.status', 1)
            ->whereNull('referensi.deleted_at')
            ->first();

        $this->employeeStatus = $statusPegawai?->nama_status ?? '-';

        /*
        |--------------------------------------------------------------------------
        | Statistik Absensi Bulan Ini
        |--------------------------------------------------------------------------
        */

        $baseQuery = DB::table('kepegawaian_absensi')
            ->where('pegawai_id', $userId)
            ->whereMonth('tgl_in', $month)
            ->whereYear('tgl_in', $year)
            ->whereNull('deleted_at');

        $this->stats = [
            'hadir' => (clone $baseQuery)
                ->where('jenis', 1)
                ->where('terlambat', 0)
                ->whereNotNull('tgl_out')
                ->count(),

            'absenOne' => (clone $baseQuery)
                ->where('jenis', 1)
                ->whereNull('tgl_out')
                ->count(),

            'terlambat' => (clone $baseQuery)
                ->where('jenis', 1)
                ->where('terlambat', 1)
                ->count(),

            'ijin' => (clone $baseQuery)
                ->where('jenis', 3)
                ->count(),
        ];

        /*
        |--------------------------------------------------------------------------
        | Jadwal Shift Hari Ini
        |--------------------------------------------------------------------------
        */

        $getJadwal = jadwal_detail::leftJoin(
            'kepegawaian_jadwal',
            function ($join) {
                $join->on(
                    'kepegawaian_jadwal.id',
                    '=',
                    'kepegawaian_jadwal_detail.id_jadwal'
                )->whereNull('kepegawaian_jadwal.deleted_at');
            }
        )
            ->select(
                'kepegawaian_jadwal_detail.' . $columnDay,
                'kepegawaian_jadwal.pegawai_id as atasan',
                'kepegawaian_jadwal.progress'
            )
            ->where('kepegawaian_jadwal_detail.pegawai_id', $userId)
            ->whereIn('kepegawaian_jadwal.progress', [2, 3])
            ->where('kepegawaian_jadwal.bulan', $month)
            ->where('kepegawaian_jadwal.tahun', $year)
            ->whereNull('kepegawaian_jadwal_detail.deleted_at')
            ->orderByDesc('kepegawaian_jadwal_detail.updated_at')
            ->first();

        $this->shiftName = null;
        $this->shiftTime = null;
        $this->shiftDescription = 'Jadwal belum tersedia';

        if ($getJadwal) {
            $shiftCode = $getJadwal->{$columnDay};

            if ((int) $getJadwal->progress === 2) {
                $this->shiftDescription = 'Dalam Proses Validasi';
            } else {
                $xshift = ref_shift::leftJoin(
                    'referensi_jadwal_users',
                    function ($join) {
                        $join->on(
                            'referensi_jadwal_users.pegawai_id',
                            '=',
                            'referensi_jadwal_shift.pegawai_id'
                        )->whereNull('referensi_jadwal_users.deleted_at');
                    }
                )
                    ->whereRaw(
                        "
                        FIND_IN_SET(
                            ?,
                            REPLACE(
                                REPLACE(
                                    REPLACE(
                                        referensi_jadwal_users.staf,
                                        '\"',
                                        ''
                                    ),
                                    '[',
                                    ''
                                ),
                                ']',
                                ''
                            )
                        )
                        ",
                        [$getJadwal->atasan]
                    )
                    ->where('referensi_jadwal_shift.singkat', $shiftCode)
                    ->whereNull('referensi_jadwal_shift.deleted_at')
                    ->first();

                if ($xshift) {
                    $this->shiftName = $xshift->shift;

                    if (
                        $xshift->berangkat !== '00:00:00' ||
                        $xshift->pulang !== '00:00:00'
                    ) {
                        $this->shiftTime =
                            Carbon::parse($xshift->berangkat)->format('H.i')
                            . ' - ' .
                            Carbon::parse($xshift->pulang)->format('H.i')
                            . ' WIB';
                    }
                }

                if ($shiftCode === 'L') {
                    $this->shiftDescription = 'Libur / Tidak Masuk';
                } elseif ($shiftCode === 'C') {
                    $this->shiftDescription = 'Cuti / Tidak Masuk';
                } elseif ($this->shiftTime) {
                    $this->shiftDescription = $this->shiftTime;
                } elseif ($this->shiftName) {
                    $this->shiftDescription = $this->shiftName;
                } else {
                    $this->shiftDescription = 'Jadwal tidak ditemukan';
                }
            }
        }

        /*
        |--------------------------------------------------------------------------
        | Informasi Jadwal Bulanan
        |--------------------------------------------------------------------------
        */

        $show = jadwal::join(
            'users as pegawai',
            'pegawai.id',
            '=',
            'kepegawaian_jadwal.pegawai_id'
        )
            ->leftJoin(
                'users_foto as foto_user',
                'foto_user.user_id',
                '=',
                'pegawai.id'
            )
            ->join(
                'users as verif_user',
                'verif_user.id',
                '=',
                'kepegawaian_jadwal.verif'
            )
            ->join(
                'users as valid_user',
                'valid_user.id',
                '=',
                'kepegawaian_jadwal.valid'
            )
            ->join('referensi_jadwal_users', function ($join) {
                $join->on(
                    DB::raw(
                        'JSON_CONTAINS(
                            referensi_jadwal_users.staf,
                            JSON_QUOTE(
                                CAST(kepegawaian_jadwal.pegawai_id AS CHAR)
                            )
                        )'
                    ),
                    '=',
                    DB::raw('1')
                )->whereNull('referensi_jadwal_users.deleted_at');
            })
            ->select(
                'kepegawaian_jadwal.*',
                'foto_user.filename as foto_pegawai',
                'referensi_jadwal_users.unit',
                'pegawai.nama as nama_pegawai',
                'verif_user.nama as nama_verif',
                'valid_user.nama as nama_valid'
            )
            ->whereNull('foto_user.deleted_at')
            ->where('kepegawaian_jadwal.bulan', $month)
            ->where('kepegawaian_jadwal.tahun', $year)
            ->whereJsonContains(
                'kepegawaian_jadwal.staf',
                (string) $userId
            )
            ->whereNull('kepegawaian_jadwal.deleted_at')
            ->orderByDesc('kepegawaian_jadwal.updated_at')
            ->first();

        if ($show) {
            $schedulePhoto = null;

            if ($show->foto_pegawai) {
                $filename = preg_replace(
                    '#^(public/|storage/)+#',
                    '',
                    ltrim(trim($show->foto_pegawai), '/')
                );

                $schedulePhoto = 'https://simrsmu.com/storage/' . $filename;
            }

            $this->schedule = [
                'bulan' => $now->translatedFormat('F'),
                'tahun' => $year,
                'nama_pegawai' => $show->nama_pegawai,
                'nama_verif' => $show->nama_verif,
                'nama_valid' => $show->nama_valid,
                'unit' => $show->unit,
                'foto_pegawai' => $schedulePhoto,
                'updated_at' => $show->updated_at
                    ? Carbon::parse($show->updated_at)
                        ->translatedFormat('l, d F Y H:i')
                    : '-',
            ];
        } else {
            $this->schedule = [];
        }
    }

    public function refreshDashboard(): void
    {
        $this->loadDashboard();
    }

    public function render()
    {
        return view('livewire.dashboard.index')
            ->layout('layouts.app', [
                'title' => 'Dashboard',
            ]);
    }
}
