<?php

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Web Routes
|--------------------------------------------------------------------------
|
| Here is where you can register web routes for your application. These
| routes are loaded by the RouteServiceProvider within a group which
| contains the "web" middleware group. Now create something great!
|
*/

use App\Livewire\Dashboard;
use App\Livewire\Jadwal;
use App\Livewire\Absensi;
use App\Livewire\Rekap;
use App\Livewire\RekapDetail;
use App\Models\absensi as AbsensiModel;
use App\Livewire\Setting;
use App\Livewire\Login;

use App\Http\Controllers\Absensi\WebAbsenController;
use App\Http\Controllers\Auth\LogoutController;

/*
|--------------------------------------------------------------------------
| E-ABSENSI VERSI 3
|--------------------------------------------------------------------------
*/
Route::middleware('guest')->group(function () {
    Route::get('/', function() {return redirect()->route('dashboard.index');});
    Route::get('/login', Login::class)->name('login');
});
Route::group(['middleware' => ['auth']], function () {
    Route::get('/dashboard', Dashboard::class)->middleware('auth')->name('dashboard.index');
    Route::get('/jadwal', Jadwal::class)->name('jadwal.index');
    Route::get('/rekap', Rekap::class)->name('rekap.index');
    Route::get('/rekap/{id}', RekapDetail::class)->whereNumber('id')->name('rekap.detail');

    // FOTO DETAIL ABSENSI
    Route::get('/rekap/{id}/foto/{status}', function ($id, $status) {
        abort_unless(in_array((string) $status, ['0', '1'], true), 404);

        $absensi = AbsensiModel::query()
            ->where('id', $id)
            ->firstOrFail();

        // 0 = foto pulang, 1 = foto berangkat
        if ((string) $status === '0') {
            if (!$absensi->path_out) {
                $path = public_path('images/noimg.jpg');
            } else {
                $path = storage_path('app/' . $absensi->path_out);
            }
        } else {
            $path = storage_path('app/' . $absensi->path_in);
        }

        abort_unless(is_file($path), 404);

        return response()->file($path, [
            'Cache-Control' => 'private, max-age=3600',
        ]);
    })->whereNumber('id')->name('rekap.foto');

    Route::get('/absensi', Absensi::class)->name('absensi.index');
    Route::prefix('absensi/aksi')
        ->name('web.absensi.')
        ->controller(WebAbsenController::class)
        ->group(function () {
            Route::post('/init', 'init')->name('init');
            Route::post('/distance', 'distance')->name('distance');

            Route::get('/validasi/jadwal/{oncall}', 'validateJadwal')
                ->where('oncall', '0|1|true|false')
                ->name('validate.jadwal');

            Route::get('/validasi/pulang', 'validatePulang')
                ->name('validate.pulang');

            Route::get('/validasi/ijin', 'validateIjin')
                ->name('validate.ijin');

            Route::post('/berangkat', 'executeBerangkat')
                ->name('execute.berangkat');

            Route::post('/pulang', 'executePulang')
                ->name('execute.pulang');

            Route::post('/ijin', 'executeIjin')
                ->name('execute.ijin');

            Route::post('/dinas-luar', 'executeDinasLuar')
                ->name('execute.dinas-luar');
        });

    Route::get('/setting', Setting::class)->name('setting.index');
});

Route::post('/logout', LogoutController::class)
    ->middleware('auth')
    ->name('logout');

// Route::get('/demo', function () {
//     return view('pages.index');
// });

/*
|--------------------------------------------------------------------------
| E-ABSENSI VERSI OLD
|--------------------------------------------------------------------------
*/
// Auth::routes(['register' => false]);

// Route::get('/signin', [App\Http\Controllers\Auth\AuthController::class, 'index'])->name('auth.signin');

// Route::group(['middleware' => ['auth']], function () {
//     Route::get('/', [App\Http\Controllers\DashboardController::class, 'index'])->name('dashboard');
//     Route::get('/absensi', [App\Http\Controllers\Absensi\AbsenController::class, 'index'])->name('absensi.index');
//     Route::get('/rekap', [App\Http\Controllers\Rekap\RekapController::class, 'index'])->name('rekap.index');
//     Route::get('/rekap/{id}', [App\Http\Controllers\Rekap\RekapController::class, 'detail'])->name('rekap.detail');
//     Route::get('/jadwal', [App\Http\Controllers\Jadwal\JadwalController::class, 'index'])->name('jadwal.index');
// });

Route::fallback(function () {
    return redirect()->route('dashboard.index'); // Mengarahkan ke dashboard
});
