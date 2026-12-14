<?php

namespace App\Http\Controllers\Absensi;

use App\Http\Controllers\Controller;
use App\Models\absensi;
use App\Models\jadwal_detail;
use App\Models\profil_rs;
use App\Models\ref_shift;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class WebAbsenController extends Controller
{
    private const RADIUS_METER = 30;

    public function __construct(
        private readonly AbsenController $legacy
    ) {}

    /*
    |--------------------------------------------------------------------------
    | INIT DAN INFORMASI GPS
    |--------------------------------------------------------------------------
    */
    public function init(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'latitude'  => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
        ]);

        $request->merge([
            'user' => Auth::id(),
            'lokasi' => $validated['latitude'] . ',' . $validated['longitude'],
        ]);

        // Ambil seluruh status absensi dari controller legacy.
        $response = $this->legacy->init($request);

        $payload = $response->getData(true);

        // Sertakan waktu server sebagai acuan perhitungan jadwal.
        $payload['server_now'] = Carbon::now('Asia/Jakarta')
            ->toIso8601String();

        return response()->json(
            $payload,
            $response->getStatusCode()
        );
    }

    public function distance(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'latitude'  => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
        ]);

        $distance = $this->calculateDistance(
            (float) $validated['latitude'],
            (float) $validated['longitude']
        );

        return response()->json([
            'distance' => $distance,
            'radius' => self::RADIUS_METER,
            'inside' => $distance <= self::RADIUS_METER,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | VALIDASI JADWAL
    |--------------------------------------------------------------------------
    */

    public function validateJadwal(string $oncall): JsonResponse
    {
        return $this->legacy->validateJadwal(
            Auth::id(),
            filter_var($oncall, FILTER_VALIDATE_BOOLEAN)
        );
    }

    public function validatePulang(): JsonResponse
    {
        return $this->legacy->validatePulang(Auth::id());
    }

    public function validateIjin(): JsonResponse
    {
        return $this->legacy->validateIjin(Auth::id());
    }

    /*
    |--------------------------------------------------------------------------
    | EKSEKUSI BERANGKAT
    |--------------------------------------------------------------------------
    */

    public function executeBerangkat(Request $request): JsonResponse
    {
        $this->validateTransactionRequest($request);

        $validation = $this->legacy->validateJadwal(
            Auth::id(),
            $request->boolean('oncall')
        );

        $schedule = $validation->getData(true);

        if (($schedule['code'] ?? 400) !== 200) {
            return response()->json($schedule, 422);
        }

        $request->merge([
            'pegawai' => Auth::id(),
            'kd_shift' => $schedule['kd_shift'],
            'nm_shift' => $schedule['nm_shift'],
            'berangkat' => $schedule['berangkat'],
            'pulang' => $schedule['pulang'],
            'lewat_hari' => $schedule['lewat_hari'],
        ]);

        $response = $this->legacy->executeBerangkat($request);

        return $this->withSuccessMessage(
            $response,
            'berangkat',
            'Absensi Berangkat Berhasil!',
            'Absensi berangkat Anda berhasil dicatat.',
            'Selamat bekerja. Pastikan Anda menjalankan tugas sesuai jadwal yang telah ditentukan.'
        );
    }

    /*
    |--------------------------------------------------------------------------
    | EKSEKUSI PULANG
    |--------------------------------------------------------------------------
    */

    public function executePulang(Request $request): JsonResponse
    {
        $this->validateTransactionRequest($request);

        $validation = $this->legacy->validatePulang(Auth::id());
        $result = $validation->getData(true);

        if (($result['code'] ?? 400) !== 200) {
            return response()->json($result, 422);
        }

        $request->merge([
            'pegawai' => Auth::id(),
        ]);

        $response = $this->legacy->executePulang($request);

        return $this->withSuccessMessage(
            $response,
            'pulang',
            'Absensi Pulang Berhasil!',
            'Absensi pulang Anda berhasil dicatat.',
            'Terima kasih atas dedikasi dan pelayanan Anda hari ini. Selamat beristirahat.'
        );
    }

    /*
    |--------------------------------------------------------------------------
    | PENGAJUAN IJIN
    |--------------------------------------------------------------------------
    */

    public function executeIjin(Request $request): JsonResponse
    {
        $this->validateTransactionRequest($request, false);

        $request->validate([
            'keterangan' => ['required', 'string', 'min:3', 'max:1000'],
        ], [
            'keterangan.required' => 'Keterangan ijin wajib diisi.',
            'keterangan.min' => 'Keterangan ijin minimal 3 karakter.',
        ]);

        $validation = $this->legacy->validateIjin(Auth::id());
        $schedule = $validation->getData(true);

        if (($schedule['code'] ?? 400) !== 200) {
            return response()->json($schedule, 422);
        }

        $request->merge([
            'pegawai' => Auth::id(),
            'kd_shift' => $schedule['kd_shift'],
            'nm_shift' => $schedule['nm_shift'],
            'berangkat' => $schedule['berangkat'],
            'pulang' => $schedule['pulang'],
            'lewat_hari' => $schedule['lewat_hari'] ?? 0,
        ]);

        $response = $this->legacy->executeIjin($request);

        return $this->withSuccessMessage(
            $response,
            'ijin',
            'Pengajuan Ijin Berhasil!',
            'Pengajuan ijin Anda berhasil dikirim.',
            'Pengajuan telah tersimpan di sistem. Silakan menunggu proses tindak lanjut sesuai ketentuan yang berlaku.'
        );
    }

    /*
    |--------------------------------------------------------------------------
    | PENGAJUAN DINAS LUAR - JENIS 4
    |--------------------------------------------------------------------------
    */

    public function executeDinasLuar(Request $request): JsonResponse
    {
        $this->validateTransactionRequest($request, false);

        $request->validate([
            'keterangan' => ['required', 'string', 'min:3', 'max:1000'],
        ], [
            'keterangan.required' => 'Keterangan dinas luar wajib diisi.',
            'keterangan.min' => 'Keterangan dinas luar minimal 3 karakter.',
        ]);

        $this->ensureMobileDevice($request);

        $shift = $this->resolveTodayShift(Auth::id());

        if (!$shift) {
            return response()->json([
                'title' => 'Jadwal Tidak Valid',
                'message' => 'Jadwal atau referensi shift hari ini tidak ditemukan. Silakan menghubungi Administrator Jadwal.',
                'code' => 422,
            ], 422);
        }

        $image = $this->decodeImage($request->input('image'));

        if (!$image) {
            return response()->json([
                'title' => 'Foto Tidak Valid',
                'message' => 'Foto selfie tidak ditemukan atau format gambar tidak valid.',
                'code' => 422,
            ], 422);
        }

        $filename = Str::uuid()->toString() . '.' . $image['extension'];
        $path = 'public/files/kepegawaian/absensi/dinasluar/' . $filename;

        try {
            DB::beginTransaction();

            Storage::put($path, $image['binary']);

            $now = Carbon::now('Asia/Jakarta');

            $data = new absensi();
            $data->jenis = 4;
            $data->ip_in = $request->ip();
            $data->user_agent = $request->userAgent();
            $data->pegawai_id = Auth::id();
            $data->kd_shift = $shift->singkat;
            $data->nm_shift = $shift->shift;
            $data->ref_jam_masuk = Carbon::parse($shift->berangkat)->format('Y-m-d H:i:s');
            $data->ref_jam_pulang = Carbon::parse($shift->pulang)->format('Y-m-d H:i:s');
            $data->keterlambatan = null;
            $data->lembur = null;
            $data->tgl_in = $now;
            $data->tgl_out = null;
            $data->selisih_jam = null;
            $data->foto_in = $filename;
            $data->path_in = $path;
            $data->foto_out = null;
            $data->path_out = null;
            $data->lokasi_in = $request->latitude . ', ' . $request->longitude;
            $data->lokasi_out = null;
            $data->terlambat = null;
            $data->keterangan = trim($request->keterangan);
            $data->lewat_hari = 0;
            $data->is_fake_gps = $request->boolean('is_fake_gps') ? 1 : 0;
            $data->save();

            DB::commit();

            return response()->json([
                'code' => 200,
                'success' => true,
                'action' => 'dinas-luar',
                'title' => 'Pengajuan Dinas Luar Berhasil!',
                'message' => 'Pengajuan Dinas Luar Anda berhasil dikirim.',
                'detail' => 'Pengajuan telah tersimpan di sistem. Silakan melanjutkan aktivitas dinas Anda.',
                'occurred_at' => Carbon::now('Asia/Jakarta')
                    ->translatedFormat('d F Y, H:i') . ' WIB',
            ]);
        } catch (Throwable $e) {
            DB::rollBack();

            if (Storage::exists($path)) {
                Storage::delete($path);
            }

            report($e);

            return response()->json([
                'title' => 'Gagal Menyimpan',
                'message' => 'Terjadi kesalahan saat menyimpan pengajuan Dinas Luar. Silakan coba kembali.',
                'code' => 500,
            ], 500);
        }
    }

    /**
     * Menyeragamkan respons sukses transaksi absensi
     * agar dapat ditampilkan oleh SweetAlert di frontend.
     */
    private function withSuccessMessage(
        JsonResponse $response,
        string $action,
        string $title,
        string $message,
        ?string $detail = null
    ): JsonResponse {
        $payload = $response->getData(true);

        // Jangan mengubah respons gagal dari controller legacy.
        if (
            $response->getStatusCode() >= 400 ||
            (int) ($payload['code'] ?? 0) !== 200
        ) {
            return $response;
        }

        $payload['title'] = $title;
        $payload['message'] = $message;
        $payload['detail'] = $detail;
        $payload['action'] = $action;
        $payload['occurred_at'] = Carbon::now('Asia/Jakarta')
            ->translatedFormat('d F Y, H:i') . ' WIB';

        return response()->json(
            $payload,
            $response->getStatusCode()
        );
    }

    /*
    |--------------------------------------------------------------------------
    | VALIDASI TRANSAKSI DAN LOKASI
    |--------------------------------------------------------------------------
    */
    private function validateTransactionRequest(
        Request $request,
        bool $requireRadius = true
    ): void {
        $request->validate([
            'image' => ['required', 'string', 'max:10000000'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
        ], [
            'image.required' => 'Foto selfie wajib diambil sebelum mengirim absensi.',
            'latitude.required' => 'Lokasi GPS belum tersedia.',
            'longitude.required' => 'Lokasi GPS belum tersedia.',
        ]);

        if (!$this->decodeImage($request->input('image'))) {
            throw ValidationException::withMessages([
                'image' => ['Format foto tidak valid. Silakan ambil ulang foto menggunakan kamera.'],
            ]);
        }

        $this->ensureMobileDevice($request);

        if ($requireRadius) {
            $distance = $this->calculateDistance(
                (float) $request->latitude,
                (float) $request->longitude
            );

            if ($distance > self::RADIUS_METER) {
                throw ValidationException::withMessages([
                    'lokasi' => [
                        "Anda berada di luar radius absensi. Jarak saat ini {$distance} meter, sedangkan batas maksimal " . self::RADIUS_METER . ' meter.',
                    ],
                ]);
            }
        }

        $request->merge([
            'pegawai' => Auth::id(),
            'lokasi' => $request->latitude . ', ' . $request->longitude,
        ]);
    }

    private function ensureMobileDevice(Request $request): void
    {
        $userAgent = $request->userAgent() ?? '';

        // if (!preg_match('/Mobile|Android|iPhone|iPad|iPod/i', $userAgent)) {
        //     abort(response()->json([
        //         'message' => 'Absensi hanya diperbolehkan menggunakan perangkat mobile.',
        //         'code' => 403,
        //     ], 403));
        // }

        // if (preg_match('/Genymotion|Xposed|Magisk/i', $userAgent)) {
        //     abort(response()->json([
        //         'message' => 'Perangkat tidak valid untuk absensi.',
        //         'code' => 403,
        //     ], 403));
        // }
    }

    private function calculateDistance(float $latitude, float $longitude): int
    {
        $profile = profil_rs::query()->first();

        if (
            !$profile ||
            !is_numeric($profile->coord_lat) ||
            !is_numeric($profile->coord_long)
        ) {
            abort(response()->json([
                'message' => 'Koordinat lokasi rumah sakit belum dikonfigurasi.',
                'code' => 500,
            ], 500));
        }

        $earthRadius = 6371000;

        $lat1 = deg2rad((float) $profile->coord_lat);
        $lat2 = deg2rad($latitude);
        $deltaLat = deg2rad($latitude - (float) $profile->coord_lat);
        $deltaLon = deg2rad($longitude - (float) $profile->coord_long);

        $a = sin($deltaLat / 2) ** 2
            + cos($lat1) * cos($lat2) * sin($deltaLon / 2) ** 2;

        $c = 2 * atan2(sqrt($a), sqrt(1 - $a));

        return (int) round($earthRadius * $c);
    }

    /*
    |--------------------------------------------------------------------------
    | MENGAMBIL SHIFT HARI INI
    |--------------------------------------------------------------------------
    */

    private function resolveTodayShift(int|string $userId): ?ref_shift
    {
        $now = Carbon::now('Asia/Jakarta');
        $field = 'tgl' . $now->day;

        $schedule = jadwal_detail::query()
            ->leftJoin('kepegawaian_jadwal', function ($join) {
                $join->on(
                    'kepegawaian_jadwal.id',
                    '=',
                    'kepegawaian_jadwal_detail.id_jadwal'
                )->whereNull('kepegawaian_jadwal.deleted_at');
            })
            ->select([
                'kepegawaian_jadwal.pegawai_id as id_atasan',
                'kepegawaian_jadwal.progress as progress',
                'kepegawaian_jadwal_detail.' . $field . ' as kode_shift',
            ])
            ->where('kepegawaian_jadwal_detail.pegawai_id', $userId)
            ->where('kepegawaian_jadwal.bulan', $now->format('m'))
            ->where('kepegawaian_jadwal.tahun', $now->format('Y'))
            ->whereIn('kepegawaian_jadwal.progress', [2, 3])
            ->whereNull('kepegawaian_jadwal_detail.deleted_at')
            ->orderByDesc('kepegawaian_jadwal_detail.id')
            ->first();

        if (
            !$schedule ||
            !$schedule->kode_shift ||
            !$schedule->id_atasan ||
            (int) $schedule->progress !== 3
        ) {
            return null;
        }

        return ref_shift::query()
            ->leftJoin('referensi_jadwal_users', function ($join) {
                $join->on(
                    'referensi_jadwal_users.pegawai_id',
                    '=',
                    'referensi_jadwal_shift.pegawai_id'
                )->whereNull('referensi_jadwal_users.deleted_at');
            })
            ->select('referensi_jadwal_shift.*')
            ->whereRaw(
                "FIND_IN_SET(
                    ?,
                    REPLACE(REPLACE(REPLACE(referensi_jadwal_users.staf, '\"', ''), '[', ''), ']', '')
                )",
                [$schedule->id_atasan]
            )
            ->where('referensi_jadwal_shift.singkat', $schedule->kode_shift)
            ->whereNull('referensi_jadwal_shift.deleted_at')
            ->first();
    }

    /*
    |--------------------------------------------------------------------------
    | DECODE FOTO BASE64
    |--------------------------------------------------------------------------
    */

    private function decodeImage(?string $dataUrl): ?array
    {
        if (!$dataUrl || strlen($dataUrl) > 10000000) {
            return null;
        }

        if (!preg_match(
            '/^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+\/=\r\n]+)$/',
            $dataUrl,
            $matches
        )) {
            return null;
        }

        $binary = base64_decode($matches[2], true);

        if ($binary === false || strlen($binary) < 100) {
            return null;
        }

        $imageInfo = @getimagesizefromstring($binary);

        if (!$imageInfo || !in_array($imageInfo['mime'], ['image/png', 'image/jpeg'], true)) {
            return null;
        }

        return [
            'binary' => $binary,
            'extension' => $imageInfo['mime'] === 'image/png' ? 'png' : 'jpg',
        ];
    }
}
