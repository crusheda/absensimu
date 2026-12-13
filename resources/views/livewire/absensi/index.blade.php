<div
    id="absensi-app"
    class="absensi-page"
    data-user-id="{{ $user->id }}"
    data-office-lat="{{ $officeLatitude }}"
    data-office-lng="{{ $officeLongitude }}"
    data-can-oncall="{{ $canOncall ? '1' : '0' }}"
    data-init-url="{{ route('web.absensi.init') }}"
    data-distance-url="{{ route('web.absensi.distance') }}"
    data-validate-berangkat="{{ route('web.absensi.validate.jadwal', ['oncall' => $canOncall ? 1 : 0]) }}"
    data-validate-pulang="{{ route('web.absensi.validate.pulang') }}"
    data-validate-ijin="{{ route('web.absensi.validate.ijin') }}"
    data-submit-berangkat="{{ route('web.absensi.execute.berangkat') }}"
    data-submit-pulang="{{ route('web.absensi.execute.pulang') }}"
    data-submit-ijin="{{ route('web.absensi.execute.ijin') }}"
    data-submit-dinas-luar="{{ route('web.absensi.execute.dinas-luar') }}"
>
    <meta name="csrf-token" content="{{ csrf_token() }}">

    {{-- <div class="absensi-heading">
        <div>
            <div class="eyebrow">
                <i class="bi bi-calendar2-check"></i>
                E-ABSENSI
            </div>
            <h1 class="page-title">Absensi Pegawai</h1>
            <p class="page-description">
                Pastikan kamera dan lokasi GPS Anda aktif sebelum melakukan absensi.
            </p>
        </div>

        <div class="absensi-live-clock" id="absensi-clock">--:--:--</div>
    </div> --}}

    <div class="absensi-status-grid">
        <div class="absensi-status-card">
            <div class="absensi-status-icon">
                <i class="bi bi-geo-alt"></i>
            </div>
            <div class="absensi-status-content">
                <span>Lokasi GPS</span>
                <strong id="gps-status">Mencari lokasi...</strong>
                <small id="gps-distance">Jarak belum diketahui</small>
            </div>
        </div>

        <div class="absensi-status-card">
            <div class="absensi-status-icon">
                <i class="bi bi-camera-video"></i>
            </div>
            <div class="absensi-status-content">
                <span>Kamera</span>
                <strong id="camera-status">Belum aktif</strong>
                <small id="camera-description">Menunggu izin kamera</small>
            </div>
        </div>
    </div>

    {{-- INFORMASI DAN STATUS ABSENSI --}}
    <section class="absensi-message-panel" id="absensi-message-panel">

        <div class="absensi-message-heading">
            <div>
                <h3><i class="bi bi-info-circle"></i> Informasi Absensi</h3>
                <p>Status jadwal, absensi, dan validasi lokasi Anda.</p>
            </div>

            <span class="absensi-message-indicator" id="absensi-overall-badge">
                MEMUAT
            </span>
        </div>

        <div class="absensi-message-grid">

            <div class="absensi-message-item">
                <span class="absensi-message-label">
                    <i class="bi bi-geo-alt"></i> Validasi Radius
                </span>
                <strong id="absensi-radius-message">Menunggu GPS...</strong>
                <small id="absensi-radius-detail">Batas absensi 30 meter</small>
            </div>

            <div class="absensi-message-item">
                <span class="absensi-message-label">
                    <i class="bi bi-calendar-check"></i> Jadwal Dinas
                </span>
                <strong id="absensi-schedule-message">Memuat jadwal...</strong>
                <small id="absensi-schedule-detail">Memeriksa jadwal hari ini</small>
            </div>

            <div class="absensi-message-item">
                <span class="absensi-message-label">
                    <i class="bi bi-fingerprint"></i> Status Kehadiran
                </span>
                <strong id="absensi-attendance-message">Memuat status...</strong>
                <small id="absensi-attendance-detail">Memeriksa riwayat absensi hari ini</small>
            </div>

        </div>

        <div class="absensi-message-summary is-info" id="absensi-server-message" role="status" aria-live="polite">
            <i class="bi bi-info-circle-fill"></i>
            <span id="absensi-server-message-text">
                Sedang memeriksa status absensi Anda...
            </span>
        </div>

    </section>

    <section class="absensi-map-panel">
        <div class="absensi-map-heading">
            <div>
                <h3><i class="bi bi-geo-alt-fill"></i> Lokasi Absensi Live</h3>
                <p>Posisi GPS Anda dan radius lokasi absensi rumah sakit.</p>
            </div>
            <span id="map-live-status" class="absensi-map-live">
                <span></span> GPS LIVE
            </span>
        </div>

        <div id="absensi-map"></div>

        <div class="absensi-map-legend">
            <span><i class="absensi-map-dot user"></i> Posisi Anda</span>
            <span><i class="absensi-map-dot hospital"></i> Lokasi Rumah Sakit</span>
            <span><i class="absensi-map-circle"></i> Radius 30 meter</span>
        </div>
    </section>

    <div class="absensi-main-grid">
        <section class="absensi-panel absensi-camera-panel">
            <div class="absensi-panel-heading">
                <div>
                    <h3>Verifikasi Foto</h3>
                    <p>Posisikan wajah di dalam panduan kamera.</p>
                </div>

                <span class="absensi-live-indicator">
                    <span></span> LIVE
                </span>
            </div>

            <div class="absensi-camera-frame" id="camera-frame">
                <video id="absensi-video" autoplay muted playsinline></video>

                <img id="absensi-photo-preview" alt="Preview hasil foto absensi" hidden>

                <div class="absensi-face-guide">
                    <div class="absensi-face-oval"></div>
                    <span>Posisikan wajah di sini</span>
                </div>

                <div class="absensi-camera-placeholder" id="camera-placeholder">
                    <i class="bi bi-camera-video-off"></i>
                    <strong>Kamera belum aktif</strong>
                    <span>Tekan tombol Aktifkan Kamera untuk memulai.</span>
                </div>

                <canvas id="absensi-canvas" hidden></canvas>
            </div>

            <div class="absensi-capture-actions">
                <button type="button"
                        class="absensi-btn absensi-btn-primary"
                        id="btn-capture"
                        disabled>
                    <i class="bi bi-camera-fill"></i>
                    <span>Jepret Foto</span>
                </button>

                <button type="button"
                        class="absensi-btn absensi-btn-secondary"
                        id="btn-retake"
                        hidden>
                    <i class="bi bi-arrow-counterclockwise"></i>
                    Ambil Ulang
                </button>
            </div>

            <div class="absensi-photo-status" id="photo-status">
                Belum ada foto. Aktifkan kamera dan tekan tombol Jepret Foto.
            </div>

            <div class="absensi-camera-actions">
                <button type="button" class="absensi-btn absensi-btn-secondary" id="btn-camera-start">
                    <i class="bi bi-camera-video"></i>
                    Aktifkan Kamera
                </button>

                <button type="button" class="absensi-btn absensi-btn-secondary" id="btn-camera-switch" disabled>
                    <i class="bi bi-arrow-repeat"></i>
                    Ganti Kamera
                </button>

                <button type="button" class="absensi-btn absensi-btn-secondary" id="btn-camera-mirror" disabled>
                    <i class="bi bi-arrow-left-right"></i>
                    Mirror
                </button>
            </div>

            <div class="absensi-camera-note">
                <i class="bi bi-info-circle"></i>
                Foto digunakan sebagai bukti pelaksanaan absensi pegawai.
            </div>
        </section>

        <section class="absensi-panel absensi-action-panel">
            <div class="absensi-panel-heading d-flex justify-content-between">
                <div>
                    <h3>Jenis Absensi</h3>
                    <p>Pilih aktivitas yang akan dilakukan.</p>
                </div>
                <div class="absensi-live-clock" id="absensi-clock">--:--:--</div>
            </div>

            <div class="absensi-mode-grid">
                <button type="button" class="absensi-mode active" data-mode="berangkat">
                    <i class="bi bi-box-arrow-in-right"></i>
                    <span>Berangkat</span>
                    <small>Absensi masuk</small>
                </button>

                <button type="button" class="absensi-mode" data-mode="pulang">
                    <i class="bi bi-box-arrow-right"></i>
                    <span>Pulang</span>
                    <small>Absensi pulang</small>
                </button>

                <button type="button" class="absensi-mode" data-mode="ijin">
                    <i class="bi bi-clipboard2-check"></i>
                    <span>Ijin</span>
                    <small>Pengajuan ijin</small>
                </button>

                <button type="button" class="absensi-mode" data-mode="dinas-luar">
                    <i class="bi bi-briefcase"></i>
                    <span>Dinas Luar</span>
                    <small>Pengajuan dinas</small>
                </button>
            </div>

            <div class="absensi-keterangan-wrap" id="keterangan-wrap" hidden>
                <label for="absensi-keterangan">
                    Keterangan <span>* Wajib diisi</span>
                </label>
                <textarea
                    id="absensi-keterangan"
                    rows="4"
                    maxlength="1000"
                    placeholder="Tuliskan keterangan pengajuan..."
                ></textarea>
                <small id="keterangan-counter">0 / 1000 karakter</small>
            </div>

            <div class="absensi-selected-info" id="selected-info">
                <i class="bi bi-info-circle"></i>
                <span>Pastikan Anda berada di area absensi sebelum mengirim Berangkat.</span>
            </div>

            <button type="button" class="absensi-btn absensi-btn-primary absensi-submit" id="btn-submit" disabled>
                <i class="bi bi-fingerprint"></i>
                <span id="submit-label">Kirim Absensi Berangkat</span>
            </button>

            <button type="button" class="absensi-btn absensi-btn-ghost" id="btn-refresh">
                <i class="bi bi-arrow-clockwise"></i>
                Perbarui Lokasi GPS
            </button>

            <div class="absensi-feedback" id="absensi-feedback" role="status" aria-live="polite" hidden></div>
        </section>
    </div>

    <div class="absensi-security-note">
        <i class="bi bi-shield-check"></i>
        <div>
            <strong>Validasi keamanan absensi</strong>
            <p>Jadwal, lokasi, dan data absensi akan divalidasi kembali oleh server sebelum disimpan.</p>
        </div>
    </div>
</div>

@push('styles')
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
    <link rel="stylesheet" href="{{ asset('livewire/css/pages/absensi.css') }}">
@endpush

@push('scripts')
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script src="{{ asset('livewire/js/pages/absensi.js') }}"></script>
@endpush
