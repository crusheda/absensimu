<?php

namespace App\Http\Controllers\Auth;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use App\Http\Controllers\Controller;

class LogoutController extends Controller
{
    public function __invoke(Request $request)
    {
        // Logout dari guard web.
        Auth::guard('web')->logout();

        // Hapus session pengguna.
        $request->session()->invalidate();

        // Regenerasi CSRF token.
        $request->session()->regenerateToken();

        return redirect()
            ->route('login')
            ->with('success', 'Anda berhasil keluar dari E-Absensi.');
    }
}
