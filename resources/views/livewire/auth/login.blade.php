<div class="login-page">

    {{-- Background Decoration --}}
    <div class="login-background">
        <div class="login-orb login-orb-one"></div>
        <div class="login-orb login-orb-two"></div>
        <div class="login-grid"></div>
    </div>

    {{-- Theme Toggle --}}
    <button
        type="button"
        class="login-theme-toggle"
        data-login-theme-toggle
        aria-label="Ganti tema"
    >
        <i class="bi bi-sun-fill login-theme-light-icon"></i>
        <i class="bi bi-moon-stars-fill login-theme-dark-icon"></i>
    </button>

    <div class="login-container">

        {{-- Brand --}}
        <div class="login-brand">
            <div class="login-brand-logo">
                <img
                    src="{{ asset('icons/icon.svg') }}"
                    alt="Logo E-Absensi"
                    onerror="this.style.display='none'"
                >
            </div>

            <div class="login-brand-text">
                <h1>E-Absensi</h1>
                <p>RS PKU Muhammadiyah Sukoharjo</p>
            </div>
        </div>

        {{-- Login Card --}}
        <div class="login-card">

            <div class="login-card-heading">
                <div class="login-welcome-icon">
                    <i class="bi bi-person-lock"></i>
                </div>

                <h2>Selamat Datang</h2>

                <p>
                    Silakan masuk menggunakan akun E-Absensi Anda.
                </p>
            </div>

            <form wire:submit="login" class="login-form" autocomplete="on" novalidate>

                {{-- Username --}}
                <div class="login-field">
                    <label for="loginUsername">
                        Username
                    </label>

                    <div class="login-input-wrapper @error('name') is-invalid @enderror">
                        <i class="bi bi-person login-input-icon"></i>

                        <input
                            type="text"
                            id="loginUsername"
                            name="username"
                            wire:model="name"
                            placeholder="Masukkan username"
                            autocomplete="username"
                            autocapitalize="none"
                            spellcheck="false"
                            maxlength="255"
                        >

                        @if($name)
                            <button
                                type="button"
                                class="login-input-action"
                                wire:click="$set('name', '')"
                                aria-label="Hapus username"
                            >
                                <i class="bi bi-x-circle"></i>
                            </button>
                        @endif
                    </div>

                    @error('name')
                        <div class="login-error">
                            <i class="bi bi-exclamation-circle"></i>
                            {{ $message }}
                        </div>
                    @enderror
                </div>

                {{-- Password --}}
                <div class="login-field">
                    <label for="loginPassword">
                        Password
                    </label>

                    <div class="login-input-wrapper @error('password') is-invalid @enderror">
                        <i class="bi bi-lock login-input-icon"></i>

                        <input
                            type="password"
                            id="loginPassword"
                            name="password"
                            wire:model="password"
                            placeholder="Masukkan password"
                            autocomplete="current-password"
                            maxlength="255"
                        >

                        <button
                            type="button"
                            class="login-input-action"
                            data-password-toggle
                            aria-label="Tampilkan password"
                        >
                            <i class="bi bi-eye"></i>
                        </button>
                    </div>

                    @error('password')
                        <div class="login-error">
                            <i class="bi bi-exclamation-circle"></i>
                            {{ $message }}
                        </div>
                    @enderror

                    <div
                        class="login-caps-warning"
                        id="loginCapsWarning"
                        hidden
                    >
                        <i class="bi bi-exclamation-triangle"></i>
                        Caps Lock sedang aktif.
                    </div>
                </div>

                {{-- Remember Me --}}
                <div class="login-options">
                    <label class="login-remember">
                        <input
                            type="checkbox"
                            wire:model="remember"
                        >

                        <span class="login-checkbox"></span>

                        <span>Ingat saya</span>
                    </label>

                    <a
                        href="https://simrsmu.com/v4/lupa-password"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="login-forgot"
                    >
                        Lupa password?
                    </a>
                </div>

                {{-- Submit --}}
                <button
                    type="submit"
                    class="login-submit"
                    wire:loading.attr="disabled"
                    wire:target="login"
                    wire:loading.class="is-loading"
                >
                    <span wire:loading.remove wire:target="login" class="login-submit-content">
                        Masuk
                        <i class="bi bi-box-arrow-in-right"></i>
                    </span>

                    <span wire:loading wire:target="login" class="login-submit-content">
                        <span class="bi bi-arrow-repeat login-spin me-1"></span>
                        Memproses...
                    </span>
                </button>

                <div class="login-security-note">
                    <i class="bi bi-shield-check"></i>
                    <span>Koneksi dan autentikasi dilindungi sistem.</span>
                </div>

                {{-- PERINGATAN KEPATUHAN --}}
                <div class="login-integrity-alert" role="alert">
                    <div class="login-integrity-icon">
                        <i class="bi bi-shield-exclamation"></i>
                    </div>

                    <div class="login-integrity-content">
                        <strong>Komitmen Integritas dan Kedisiplinan</strong>

                        <p>
                            Segala bentuk kecurangan dalam penggunaan aplikasi
                            E-Absensi akan tercatat dalam database SDI dan
                            ditindaklanjuti sesuai dengan kebijakan yang berlaku.
                        </p>
                    </div>
                </div>

            </form>

        </div>

        {{-- Footer --}}
        <div class="login-footer">
            <span>
                &copy; {{ date('Y') }} E-Absensi
            </span>

            <span class="login-footer-divider"></span>

            <span>Developed by <strong>Sakudewa Tech</strong></span>
        </div>

    </div>
</div>
