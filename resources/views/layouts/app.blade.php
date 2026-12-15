<!DOCTYPE html>
<html lang="id">
<head>
    <script>
        (function () {
            'use strict';

            const KEY = 'eabsensi-theme';
            const html = document.documentElement;

            html.classList.add('eabsensi-initial-load');

            let theme = 'light';

            try {
                const savedTheme = localStorage.getItem(KEY);

                if (savedTheme === 'light' || savedTheme === 'dark') {
                    theme = savedTheme;
                } else {
                    // Pengguna pertama kali membuka aplikasi:
                    // Tetapkan Light Mode dan simpan preferensinya.
                    theme = 'light';
                    localStorage.setItem(KEY, 'light');
                }
            } catch (error) {
                // Jika localStorage tidak tersedia, tetap gunakan Light Mode.
                theme = 'light';
            }

            html.setAttribute('data-theme', theme);
        })();
    </script>

    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="{{ csrf_token() }}">

    <title>{{ $title ?? 'E-Absensi' }} | E-Absensi</title>

    {{-- Satu meta theme-color saja --}}
    <meta name="theme-color" content="#f3f6fc">

    <link rel="manifest" href="{{ asset('manifest.webmanifest') }}">

    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <meta name="apple-mobile-web-app-title" content="E-Absensi">

    <link rel="icon" href="{{ asset('icons/icon_light.svg') }}" type="image/svg+xml">

    {{-- Font --}}
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet">

    {{-- Bootstrap Icons --}}
    <link rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">

    {{-- E-Absensi Design System --}}
    <link rel="stylesheet" href="{{ asset('livewire/css/app.css') }}">

    {{-- E-Absensi Per Page CSS --}}
    <link rel="stylesheet" href="{{ asset('livewire/css/pages/jadwal.css') }}">
    <link rel="stylesheet" href="{{ asset('livewire/css/pages/rekap.css') }}">
    <link rel="stylesheet" href="{{ asset('livewire/css/pages/absensi.css') }}?v={{ filemtime(public_path('livewire/css/pages/absensi.css')) }}">
    <link rel="stylesheet" href="{{ asset('livewire/css/pages/setting.css') }}">

    @livewireStyles
    @stack('styles')
</head>

<body>

<div id="appSplash" class="app-splash">
    <div class="app-splash-content">

        <div class="app-splash-logo">
            <img
                src="{{ asset('icons/icon_light.svg') }}"
                class=""
                alt="Logo"
                onerror="this.style.display='none'"
            >
            {{-- <i class="bi bi-calendar2-check"></i> --}}
        </div>

        <h1>E-Absensi</h1>

        <span>ABSENSI DIGITAL</span>

        <div class="app-splash-loader">
            <div></div>
        </div>

        <p>Menyiapkan aplikasi...</p>

    </div>
</div>

<div class="app-shell">

    {{-- Mobile Sidebar Overlay --}}
    <div class="sidebar-backdrop" id="sidebarBackdrop"></div>

    {{-- Sidebar --}}
    <aside class="app-sidebar" id="appSidebar">

        <div class="sidebar-brand">
            <a href="{{ url('/dashboard') }}" class="brand-link">
                <span class="brand-logo">
                    <img
                        src="{{ asset('icons/icon.svg') }}"
                        alt="Logo"
                        onerror="this.style.display='none'"
                    >
                    {{-- <i class="bi bi-fingerprint"></i> --}}
                </span>

                <span class="brand-text">
                    <strong>E-Absensi</strong>
                    <small>By Sakudewa Tech</small>
                </span>
            </a>

            <button type="button"
                    class="sidebar-close"
                    id="sidebarClose"
                    aria-label="Tutup menu">
                <i class="bi bi-x-lg"></i>
            </button>
        </div>

        <div class="sidebar-user">
            <img
                src="{{ $photoUrl ?? asset('images/user.png') }}"
                alt="User"
                onerror="this.src='{{ $photoUrl ?? asset('images/user.png') }}'"
            >

            <div class="sidebar-user-info">
                <strong>{{ Auth::user()->nama_lengkap ?? Auth::user()->nama ?? Auth::user()->name ?? 'Pegawai' }}</strong>
                <span>{{ Auth::user()->nip ?? 'NIP Belum Terisi' }}</span>
            </div>

            <span class="user-online-dot"></span>
        </div>

        <nav class="sidebar-navigation">

            <span class="nav-section-label">MENU UTAMA</span>

            <a href="{{ route('dashboard.index') }}"
            wire:navigate
            class="sidebar-link {{ request()->is('dashboard') ? 'active' : '' }}">
                <i class="bi bi-grid-1x2"></i>
                <span>Dashboard</span>
            </a>

            <a href="{{ route('jadwal.index') }}"
            wire:navigate
            class="sidebar-link {{ request()->is('jadwal*') ? 'active' : '' }}">
                <i class="bi bi-calendar3"></i>
                <span>Jadwal Kerja</span>
            </a>

            <a href="{{ route('absensi.index') }}"
            wire:navigate
            class="sidebar-link {{ request()->is('absensi*') ? 'active' : '' }}">
                <i class="bi bi-geo-alt"></i>
                <span>Absensi</span>
            </a>

            <a href="{{ route('rekap.index') }}"
            wire:navigate
            class="sidebar-link {{ request()->is('rekap*') ? 'active' : '' }}">
                <i class="bi bi-clipboard-data"></i>
                <span>Rekap Absensi</span>
            </a>

            {{--
            <span class="nav-section-label nav-section-spaced">
                PENGATURAN
            </span> --}}

            <a href="{{ url('/setting') }}"
                wire:navigate
                class="sidebar-link {{ request()->is('setting*') ? 'active' : '' }}">
                <i class="bi bi-gear"></i>
                <span>Pengaturan</span>
            </a>

        </nav>

        <div class="sidebar-bottom">

            <div class="sidebar-help-card">
                <span class="help-icon">
                    <i class="bi bi-headset"></i>
                </span>

                <strong>Butuh bantuan?</strong>

                <p>Hubungi Bagian SDI jika mengalami kendala.</p>
            </div>

            <button type="button"
                    class="sidebar-link theme-toggle"
                    id="themeToggle">
                <i class="bi bi-moon-stars" id="themeIcon"></i>
                <span id="themeText">Mode Gelap</span>
            </button>

            <form method="POST" action="{{ route('logout') }}" id="logoutForm">
                @csrf

                <button type="button" class="sidebar-link logout-link" id="logoutButton">
                    <i class="bi bi-box-arrow-right"></i>
                    <span>Keluar</span>
                </button>
            </form>

        </div>

    </aside>

    {{-- Main Area --}}
    <main class="app-main">

        {{-- Topbar --}}
        <header class="app-topbar">

            <div class="topbar-left">

                <button type="button"
                        class="mobile-menu-button"
                        id="sidebarOpen"
                        aria-label="Buka menu">
                    <i class="bi bi-list"></i>
                </button>

                <div class="topbar-heading">
                    <span>EMPLOYEE PORTAL</span>
                    <h2>{{ $title ?? 'Dashboard' }}</h2>
                </div>

            </div>

            <div class="topbar-right">

                <div class="topbar-clock">
                    <i class="bi bi-clock"></i>
                    <strong id="liveClock">--:--:--</strong>
                    <span>WIB</span>
                </div>

                <div class="topbar-divider"></div>

                <div class="topbar-user">
                    <div class="topbar-user-info">
                        <strong>{{ Auth::user()->nama ?? Auth::user()->name ?? 'Pegawai' }}</strong>
                        <span>Selamat bekerja!</span>
                    </div>

                    <img
                        src="{{ $photoUrl ?? asset('images/user.png') }}"
                        alt="Profile"
                    >
                </div>

            </div>

        </header>

        {{-- Page Content --}}
        <div class="app-content">
            {{ $slot }}
        </div>

    </main>

</div>

{{-- Mobile Bottom Navigation --}}
<nav class="mobile-bottom-nav">

    <a href="{{ route('dashboard.index') }}" wire:navigate
       class="{{ request()->is('dashboard') ? 'active' : '' }}">
        <i class="bi bi-grid-1x2"></i>
        <span>Home</span>
    </a>

    <a href="{{ route('jadwal.index') }}" wire:navigate
       class="{{ request()->is('jadwal*') ? 'active' : '' }}">
        <i class="bi bi-calendar3"></i>
        <span>Jadwal</span>
    </a>

    <a href="{{ route('absensi.index') }}" wire:navigate
       class="mobile-nav-main {{ request()->is('absensi*') ? 'active' : '' }}">
        <span><i class="bi bi-geo-alt"></i></span>
        <small>Absensi</small>
    </a>

    <a href="{{ route('rekap.index') }}" wire:navigate
       class="{{ request()->is('rekap*') ? 'active' : '' }}">
        <i class="bi bi-clipboard-data"></i>
        <span>Rekap</span>
    </a>

    <a href="{{ url('/setting') }}" wire:navigate
       class="{{ request()->is('setting*') ? 'active' : '' }}">
        <i class="bi bi-person"></i>
        <span>Akun</span>
    </a>

</nav>

<script src="{{ asset('livewire/js/app.js') }}" defer></script>

{{-- SweetAlert2 --}}
<script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>

{{-- Chart.js --}}
<script
    src="https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js"
></script>

<script>
    document.addEventListener('click', function (event) {
        const button = event.target.closest('#logoutButton');

        if (!button) return;

        event.preventDefault();

        const form = document.getElementById('logoutForm');

        if (!form) return;

        Swal.fire({
            icon: 'question',
            title: 'Konfirmasi Keluar',
            text: 'Apakah Anda yakin ingin keluar dari aplikasi E-Absensi?',
            showCancelButton: true,
            confirmButtonText: 'Ya, Keluar',
            cancelButtonText: 'Batal',
            reverseButtons: true,
            focusCancel: true,
            buttonsStyling: false,
            customClass: {
                confirmButton: 'btn btn-danger ms-2',
                cancelButton: 'btn btn-secondary'
            }
        }).then((result) => {
            if (result.isConfirmed) {
                form.submit();
            }
        });
    });
</script>
@livewireScripts
<script src="{{ asset('livewire/js/pull-to-refresh.js') }}?v={{ filemtime(public_path('livewire/js/pull-to-refresh.js')) }}"></script>

<script src="{{ asset('livewire/js/pwa.js') }}"></script>
<script src="{{ asset('livewire/js/splash.js') }}"></script>

{{-- Leaflet harus tersedia sebelum absensi.js --}}
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>

{{-- Cache busting agar versi JS terbaru dimuat --}}
<script src="{{ asset('livewire/js/pages/absensi.js') }}?v={{ filemtime(public_path('livewire/js/pages/absensi.js')) }}"></script>

<script src="{{ asset('livewire/js/pages/jadwal.js') }}"></script>
<script src="{{ asset('livewire/js/pages/rekap.js') }}"></script>
<script src="{{ asset('livewire/js/pages/setting.js') }}"></script>

@stack('scripts')

</body>
</html>
