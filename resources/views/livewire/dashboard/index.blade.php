<div class="dashboard-page">

    {{-- Welcome --}}
    <section class="welcome-section">
        <div>
            <h1 class="welcome-title">
                Selamat datang,<br>
                <span>{{ $employeeName }}</span>
            </h1>

            <p class="welcome-subtitle">
                Semoga aktivitas Anda hari ini berjalan lancar.
            </p>
        </div>

        <div class="welcome-profile">
            <img
                src="{{ $photoUrl ?? asset('images/user.png') }}"
                alt="Foto profil"
                class="welcome-avatar"
            >

            <div>
                <strong>{{ $employeeName }}</strong>
                <span>{{ $employeeStatus }}</span>
            </div>
        </div>
    </section>

    {{-- Hero Schedule --}}
    <section class="hero-schedule glass-panel">
        <div class="hero-decoration hero-decoration-one"></div>
        <div class="hero-decoration hero-decoration-two"></div>

        <div class="hero-content">
            <div class="hero-topline">
                <span class="hero-label">
                    <i class="bi bi-calendar2-check"></i>
                    JADWAL HARI INI
                </span>

                <span class="hero-date">
                    {{ $todayDate }}
                </span>
            </div>

            <div class="hero-shift">
                @if($shiftName)
                    <span class="hero-shift-name">
                        {{ $shiftName }}
                    </span>
                @else
                    <span class="hero-shift-name">
                        Jadwal Kerja
                    </span>
                @endif

                <h2>{{ $shiftDescription }}</h2>

                @if($shiftTime)
                    <p>
                        <i class="bi bi-clock"></i>
                        {{ $shiftTime }}
                    </p>
                @else
                    <p>
                        <i class="bi bi-info-circle"></i>
                        Silakan perhatikan informasi jadwal Anda.
                    </p>
                @endif
            </div>

            <div class="hero-bottom">
                <div class="hero-employee-status">
                    <span class="hero-status-icon">
                        <i class="bi bi-person-check"></i>
                    </span>

                    <div>
                        <small>Status Pegawai</small>
                        <strong>{{ $employeeStatus }}</strong>
                    </div>
                </div>

                <div class="hero-calendar">
                    <small>{{ $monthLabel }}</small>
                    <strong>{{ $dayNumber }}</strong>
                </div>
            </div>
        </div>
    </section>

    {{-- Statistics --}}
    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-eyebrow">RINGKASAN KEHADIRAN</span>
                <h3>Aktivitas {{ $monthLabel }}</h3>
                <p>Rekap absensi Anda pada bulan berjalan.</p>
            </div>

            <a href="{{ route('rekap.index') }}" wire:navigate class="section-link">
                Lihat rekap
                <i class="bi bi-arrow-up-right"></i>
            </a>
        </div>

        <div class="stats-grid">

            <div class="stat-card stat-blue">
                <div class="stat-card-top">
                    <span class="stat-icon">
                        <i class="bi bi-check2-circle"></i>
                    </span>
                    <span class="stat-trend">TEPAT WAKTU</span>
                </div>

                <strong class="stat-value"
                        data-count="{{ $stats['hadir'] }}">
                    {{ $stats['hadir'] }}
                </strong>

                <span class="stat-label">Kehadiran selesai</span>
            </div>

            <div class="stat-card stat-amber">
                <div class="stat-card-top">
                    <span class="stat-icon">
                        <i class="bi bi-hourglass-split"></i>
                    </span>
                    <span class="stat-trend">ABSENSI</span>
                </div>

                <strong class="stat-value"
                        data-count="{{ $stats['absenOne'] }}">
                    {{ $stats['absenOne'] }}
                </strong>

                <span class="stat-label">Absen satu kali</span>
            </div>

            <div class="stat-card stat-rose">
                <div class="stat-card-top">
                    <span class="stat-icon">
                        <i class="bi bi-alarm"></i>
                    </span>
                    <span class="stat-trend">PERHATIAN</span>
                </div>

                <strong class="stat-value"
                        data-count="{{ $stats['terlambat'] }}">
                    {{ $stats['terlambat'] }}
                </strong>

                <span class="stat-label">Keterlambatan</span>
            </div>

            <div class="stat-card stat-green">
                <div class="stat-card-top">
                    <span class="stat-icon">
                        <i class="bi bi-calendar-x"></i>
                    </span>
                    <span class="stat-trend">IZIN</span>
                </div>

                <strong class="stat-value"
                        data-count="{{ $stats['ijin'] }}">
                    {{ $stats['ijin'] }}
                </strong>

                <span class="stat-label">Izin / tidak masuk</span>
            </div>

        </div>
    </section>

    {{-- Schedule Information --}}
    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-eyebrow">INFORMASI UNIT</span>
                <h3>Jadwal Bulanan</h3>
                <p>Informasi pembaruan jadwal kerja Anda.</p>
            </div>

            <a href="{{ route('jadwal.index') }}" wire:navigate class="section-link">
                Buka jadwal
                <i class="bi bi-arrow-up-right"></i>
            </a>
        </div>

        @if(!empty($schedule))
            <div class="schedule-card glass-panel">
                <div class="schedule-card-main">
                    <div class="schedule-avatar">
                        <img
                            src="{{ $schedule['foto_pegawai'] ?: asset('images/user.png') }}"
                            alt="Admin jadwal"
                        >
                    </div>

                    <div class="schedule-info">
                        <span class="schedule-period">
                            {{ $schedule['bulan'] }} {{ $schedule['tahun'] }}
                        </span>

                        <h4>{{ $schedule['nama_pegawai'] }}</h4>

                        <p>
                            <i class="bi bi-building"></i>
                            {{ $schedule['unit'] ?: 'Unit tidak tersedia' }}
                        </p>
                    </div>

                    <a href="{{ route('jadwal.index') }}" wire:navigate class="btn-glass-primary schedule-button">
                        <i class="bi bi-calendar-week"></i>
                        Lihat jadwal
                    </a>
                </div>

                <div class="schedule-card-footer">
                    <span>
                        <i class="bi bi-arrow-repeat"></i>
                        Terakhir diperbarui
                    </span>

                    <strong>{{ $schedule['updated_at'] }}</strong>
                </div>
            </div>
        @else
            <div class="empty-state glass-panel">
                <span class="empty-state-icon">
                    <i class="bi bi-calendar2-minus"></i>
                </span>

                <h4>Jadwal belum tersedia</h4>

                <p>
                    Informasi jadwal bulanan belum tersedia untuk periode ini.
                    Silakan hubungi admin jadwal jika diperlukan.
                </p>

                <a href="{{ route('jadwal.index') }}" wire:navigate class="btn-glass-secondary">
                    <i class="bi bi-calendar3"></i>
                    Periksa jadwal
                </a>
            </div>
        @endif
    </section>

    {{-- Quick Links --}}
    <section class="dashboard-section">
        <div class="section-heading">
            <div>
                <span class="section-eyebrow">AKSES CEPAT</span>
                <h3>Menu lainnya</h3>
                <p>Akses fitur E-Absensi dengan lebih mudah.</p>
            </div>
        </div>

        <div class="quick-links-grid">

            <a href="{{ route('jadwal.index') }}" wire:navigate class="quick-link-card">
                <span class="quick-link-icon quick-blue">
                    <i class="bi bi-calendar3"></i>
                </span>

                <span>
                    <strong>Jadwal Kerja</strong>
                    <small>Lihat jadwal bulanan</small>
                </span>

                <i class="bi bi-arrow-up-right quick-arrow"></i>
            </a>

            <a href="{{ route('rekap.index') }}" wire:navigate class="quick-link-card">
                <span class="quick-link-icon quick-purple">
                    <i class="bi bi-clipboard-data"></i>
                </span>

                <span>
                    <strong>Rekap Absensi</strong>
                    <small>Riwayat kehadiran</small>
                </span>

                <i class="bi bi-arrow-up-right quick-arrow"></i>
            </a>

            <a href="{{ route('absensi.index') }}" wire:navigate class="quick-link-card">
                <span class="quick-link-icon quick-green">
                    <i class="bi bi-geo-alt"></i>
                </span>

                <span>
                    <strong>Absensi</strong>
                    <small>Presensi dengan GPS</small>
                </span>

                <i class="bi bi-arrow-up-right quick-arrow"></i>
            </a>

            <a href="{{ route('setting.index') }}" wire:navigate class="quick-link-card">
                <span class="quick-link-icon quick-orange">
                    <i class="bi bi-gear"></i>
                </span>

                <span>
                    <strong>Pengaturan</strong>
                    <small>Profil dan preferensi</small>
                </span>

                <i class="bi bi-arrow-up-right quick-arrow"></i>
            </a>

        </div>
    </section>

    {{-- Footer --}}
    <footer class="dashboard-footer">
        <span>© {{ now()->year }} E-Absensi</span>
        <span>Powered by Sakudewa Tech</span>
    </footer>

</div>
