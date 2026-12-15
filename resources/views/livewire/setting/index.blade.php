<div class="setting-page">

    {{-- <div class="page-header" style="margin-bottom:0px;">
        <div>
            <div class="eyebrow">
                <i class="bi bi-gear"></i>
                E-ABSENSI
            </div>
            <h1 class="page-title">Pengaturan</h1>

            <p class="page-description">
                Atur tampilan dan preferensi aplikasi Anda.
            </p>
        </div>
    </div> --}}

    {{-- INFORMASI PENGGUNA --}}
    <section class="setting-profile-card">
        <div class="setting-avatar">
            <img
                src="{{ $photoUrl }}"
                alt="Foto profil"
                class="welcome-avatar"
            >
        </div>

        <div class="setting-profile-info">
            <strong>{{ $user->nama_lengkap ?? $user->nama ?? $user->name ?? 'Pegawai' }}</strong>

            <span>{{ $user->email ?? '-' }}</span>
            {!! Auth::user()->nip ? '<small>'.Auth::user()->nip.'</small>' : '' !!}
        </div>

        <div class="setting-profile-status">
            <span></span>
            Aktif
        </div>
    </section>

    {{-- TAMPILAN --}}
    <section class="setting-section">
        <div class="setting-section-header">
            <div class="setting-section-icon">
                <i class="bi bi-palette"></i>
            </div>

            <div>
                <h3>Tampilan Aplikasi</h3>
                <p>Sesuaikan tampilan aplikasi.</p>
            </div>
        </div>

        <div class="setting-theme-grid">

            <button
                type="button"
                class="setting-theme-option"
                data-theme-option="light"
            >
                <div class="theme-preview theme-preview-light">
                    <div></div>
                    <div></div>
                    <div></div>
                </div>

                <span>
                    <i class="bi bi-sun"></i>
                    Terang
                </span>
            </button>

            <button
                type="button"
                class="setting-theme-option"
                data-theme-option="dark"
            >
                <div class="theme-preview theme-preview-dark">
                    <div></div>
                    <div></div>
                    <div></div>
                </div>

                <span>
                    <i class="bi bi-moon-stars"></i>
                    Gelap
                </span>
            </button>

        </div>
    </section>

    {{-- INSTALASI PWA --}}
    <section class="setting-section">
        <div class="setting-section-header">
            <div class="setting-section-icon">
                <i class="bi bi-phone"></i>
            </div>

            <div>
                <h3>Instalasi Aplikasi</h3>
                <p>Gunakan E-Absensi langsung dari perangkat Anda.</p>
            </div>
        </div>

        <div class="setting-install-card">
            <div class="setting-install-logo">
                <img
                    src="{{ asset('icons/icon_light.svg') }}"
                    class=""
                    alt="Logo"
                    onerror="this.style.display='none'"
                >
                {{-- <i class="bi bi-calendar2-check"></i> --}}
            </div>

            <div class="setting-install-content">
                <strong>E-Absensi</strong>
                <span>Aplikasi Absensi Digital</span>
                <small id="pwaInstallStatus">
                    Memeriksa status instalasi...
                </small>
            </div>

            <button
                type="button"
                class="btn btn-primary"
                id="pwaInstallButton"
                hidden
            >
                <i class="bi bi-download"></i>
                Instal
            </button>
        </div>

        <div
            class="setting-install-help"
            id="pwaInstallHelp"
            hidden
        >
            <i class="bi bi-info-circle"></i>
            <span id="pwaInstallHelpText"></span>
        </div>
    </section>

    {{-- ANDROID APP - GOOGLE PLAY STORE --}}
    <section
        class="setting-section setting-android-playstore"
        id="settingAndroidPlayStore"
        hidden
    >
        <div class="setting-section-header">
            <div class="setting-section-icon setting-playstore-icon">
                <i class="bi bi-google-play"></i>
            </div>

            <div>
                <h3>E-Absensi Android</h3>
                <p>Lebih praktis dengan aplikasi Android.</p>
            </div>
        </div>

        <a
            href="https://play.google.com/store/apps/details?id=com.sakudewa.absensi&amp;pcampaignid=web_share"
            class="setting-playstore-card"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Download E-Absensi di Google Play Store"
        >
            <img
                src="{{ asset('images/eabsensi_play_store_promotion.png') }}"
                alt="E-Absensi is already on Play Store"
                class="setting-playstore-image"
                loading="lazy"
            >

            <div class="setting-playstore-footer">
                <div class="setting-playstore-description">
                    <strong>Download E-Absensi</strong>
                    <span>
                        Nikmati pengalaman absensi yang lebih mudah
                        langsung dari smartphone Android Anda.
                    </span>
                </div>

                <span class="setting-playstore-button">
                    <i class="bi bi-google-play"></i>
                    Google Play
                    <i class="bi bi-arrow-up-right"></i>
                </span>
            </div>
        </a>
    </section>

    {{-- INFORMASI APLIKASI --}}
    <section class="setting-section">
        <div class="setting-section-header">
            <div class="setting-section-icon">
                <i class="bi bi-info-circle"></i>
            </div>

            <div>
                <h3>Informasi Aplikasi</h3>
                <p>Informasi versi dan status aplikasi.</p>
            </div>
        </div>

        <div class="setting-info-list">
            <div>
                <span>Nama Aplikasi</span>
                <strong>E-Absensi</strong>
            </div>

            <div>
                <span>Developer</span>
                <strong>Sakudewa Tech</strong>
            </div>

            <div>
                <span>Versi Aplikasi</span>
                <strong>v{{ $version }}</strong>
            </div>

            <div>
                <span>Status Koneksi</span>
                <strong id="pwaNetworkStatus">Memeriksa...</strong>
            </div>

            <div>
                <span>Status PWA</span>
                <strong id="pwaAppStatus">Memeriksa...</strong>
            </div>
        </div>
    </section>

    <div class="setting-logout-card">

        <div class="setting-logout-info">
            <div class="setting-logout-symbol">
                <i class="bi bi-box-arrow-right"></i>
            </div>

            <div>
                <strong>Keluar dari Akun</strong>
                <span>
                    Akhiri sesi dan keluar dari aplikasi E-Absensi.
                </span>
            </div>
        </div>

        <form
            id="settingLogoutForm"
            method="POST"
            action="{{ route('logout') }}"
        >
            @csrf

            <button
                type="button"
                class="setting-logout-button"
                id="settingLogoutButton"
            >
                <i class="bi bi-box-arrow-right"></i>
                <span>Logout</span>
            </button>
        </form>

    </div>

</div>
