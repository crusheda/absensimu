@php
    $jenisLabel = match ((int) $record->jenis) {
        1 => 'Shift ' . ($record->nm_shift ?? '-'),
        3 => 'Ijin / Tidak Masuk',
        default => 'Jaga OnCall',
    };

    $isLate = (int) $record->terlambat !== 0;

    $tanggalMasuk = $record->tgl_in
        ? \Carbon\Carbon::parse($record->tgl_in)
        : null;

    $tanggalKeluar = $record->tgl_out
        ? \Carbon\Carbon::parse($record->tgl_out)
        : null;
@endphp

{{-- Library eksternal dimuat melalui Livewire Assets --}}
@assets
    <link
        rel="stylesheet"
        href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
    >

    <link
        rel="stylesheet"
        href="https://cdn.jsdelivr.net/npm/glightbox/dist/css/glightbox.min.css"
    >

    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/glightbox/dist/js/glightbox.min.js"></script>
@endassets

{{-- ROOT ELEMENT: hanya satu --}}
<div class="rekap-detail-page">

    {{-- HEADER HALAMAN --}}
    <div class="page-header">
        <div>
            <div class="eyebrow">
                <i class="bi bi-clock-history"></i>
                E-ABSENSI
            </div>

            <h1 class="page-title">Detail Absensi</h1>

            <p class="page-description">
                Informasi lengkap aktivitas absensi Anda.
            </p>
        </div>

        <a href="{{ route('rekap.index') }}" class="btn-glass-secondary" wire:navigate>
            <i class="bi bi-arrow-left"></i>
            Kembali
        </a>
    </div>

    {{-- HEADER DETAIL --}}
    <section class="rekap-detail-hero">

        <div class="rekap-detail-hero-top">
            <div>
                <span class="rekap-detail-caption">NOMOR ABSENSI</span>

                <h2>
                    Absensi <span>#{{ $record->id }}</span>
                </h2>

                <p>{{ $jenisLabel }}</p>
            </div>

            @if ($isLate)
                <span class="rekap-status status-danger">
                    <i class="bi bi-clock-history"></i>
                    TERLAMBAT
                </span>
            @else
                <span class="rekap-status status-success">
                    <i class="bi bi-check-circle"></i>
                    TEPAT WAKTU
                </span>
            @endif
        </div>

        <div class="rekap-detail-hero-bottom">
            <div>
                <i class="bi bi-calendar3"></i>
                {{ $tanggalMasuk?->translatedFormat('l, d F Y') ?? '-' }}
            </div>

            <div>
                <i class="bi bi-clock"></i>
                {{ $tanggalMasuk?->format('H:i') ?? '--:--' }} WIB
            </div>
        </div>

    </section>

    {{-- LOKASI ABSENSI --}}
    <div class="rekap-location-grid">

        {{-- LOKASI MASUK --}}
        <section class="rekap-panel rekap-location-card">

            <div class="rekap-panel-header">
                <div>
                    <span class="section-eyebrow">LOKASI GPS</span>
                    <h3>Absen Berangkat</h3>
                </div>

                <span class="rekap-location-label location-in">
                    <i class="bi bi-geo-alt"></i>
                    Masuk
                </span>
            </div>

            <div
                class="rekap-map"
                id="rekapMapIn"
                wire:ignore
            ></div>

            <div class="rekap-location-info">
                <div>
                    <span>Tanggal</span>
                    <strong>
                        {{ $tanggalMasuk?->translatedFormat('d F Y') ?? '-' }}
                    </strong>
                </div>

                <div>
                    <span>Waktu</span>
                    <strong>
                        {{ $tanggalMasuk?->format('H:i:s') ?? '-' }} WIB
                    </strong>
                </div>
            </div>

            <div class="rekap-detail-extra">
                <span>Keterlambatan</span>
                <strong>{{ $record->keterlambatan ?: '-' }}</strong>
            </div>

        </section>

        {{-- LOKASI PULANG --}}
        <section class="rekap-panel rekap-location-card">

            <div class="rekap-panel-header">
                <div>
                    <span class="section-eyebrow">LOKASI GPS</span>
                    <h3>Absen Pulang</h3>
                </div>

                <span class="rekap-location-label location-out">
                    <i class="bi bi-geo-alt"></i>
                    Pulang
                </span>
            </div>

            @if ($record->lokasi_out)
                <div
                    class="rekap-map"
                    id="rekapMapOut"
                    wire:ignore
                ></div>
            @else
                <div class="rekap-map rekap-map-empty">
                    <i class="bi bi-geo-alt"></i>
                    <strong>Belum Absen Pulang</strong>
                    <span>Lokasi GPS pulang belum tersedia.</span>
                </div>
            @endif

            <div class="rekap-location-info">
                <div>
                    <span>Tanggal</span>
                    <strong>
                        {{ $tanggalKeluar?->translatedFormat('d F Y') ?? '-' }}
                    </strong>
                </div>

                <div>
                    <span>Waktu</span>
                    <strong>
                        {{ $tanggalKeluar?->format('H:i:s') ?? '-' }} WIB
                    </strong>
                </div>
            </div>

            <div class="rekap-detail-extra">
                <span>Durasi Bekerja</span>
                <strong>{{ $record->selisih_jam ?: '-' }}</strong>
            </div>

            <div class="rekap-detail-extra">
                <span>Durasi Lembur</span>
                <strong>{{ $record->lembur ?: '-' }}</strong>
            </div>

        </section>

    </div>

    {{-- KETERANGAN --}}
    <section class="rekap-panel mb-4">

        <div class="rekap-panel-header">
            <div>
                <span class="section-eyebrow">INFORMASI</span>
                <h3>Keterangan Absensi</h3>
            </div>

            <div class="rekap-panel-heading-icon">
                <i class="bi bi-card-text"></i>
            </div>
        </div>

        <div class="rekap-description">
            {{ $record->keterangan ?: 'Tidak ada.' }}
        </div>

    </section>

    {{-- BUKTI FOTO --}}
    <section class="rekap-panel">

        <div class="rekap-panel-header">
            <div>
                <span class="section-eyebrow">LAMPIRAN</span>
                <h3>Bukti Foto Absensi</h3>
                <p>Tekan foto untuk melihat ukuran penuh.</p>
            </div>

            <div class="rekap-panel-heading-icon">
                <i class="bi bi-camera"></i>
            </div>
        </div>

        <div class="rekap-photo-grid">

            {{-- FOTO BERANGKAT --}}
            <div class="rekap-photo-card">
                <a
                    href="{{ route('rekap.foto', [$record->id, 1]) }}"
                    class="rekap-photo-link glightbox"
                    data-gallery="rekap-photos"
                    data-type="image"
                    data-title="Foto Absen Masuk / Berangkat"
                >
                    <img
                        src="{{ route('rekap.foto', [$record->id, 1]) }}"
                        alt="Foto Absen Berangkat"
                        loading="lazy"
                    >

                    <span class="rekap-photo-zoom">
                        <i class="bi bi-zoom-in"></i>
                    </span>
                </a>

                <strong>Berangkat</strong>
            </div>

            {{-- FOTO PULANG --}}
            <div class="rekap-photo-card">
                <a
                    href="{{ route('rekap.foto', [$record->id, 0]) }}"
                    class="rekap-photo-link glightbox"
                    data-gallery="rekap-photos"
                    data-type="image"
                    data-title="Foto Absen Pulang"
                >
                    <img
                        src="{{ route('rekap.foto', [$record->id, 0]) }}"
                        alt="Foto Absen Pulang"
                        loading="lazy"
                    >

                    <span class="rekap-photo-zoom">
                        <i class="bi bi-zoom-in"></i>
                    </span>
                </a>

                <strong>Pulang</strong>
            </div>

        </div>
    </section>

</div>

{{-- JAVASCRIPT KOMPONEN --}}
@script
<script>
    (() => {
        const locationIn = @js($record->lokasi_in);
        const locationOut = @js($record->lokasi_out);

        /**
         * Mengubah string koordinat menjadi array latitude dan longitude.
         */
        function parseCoordinate(value) {
            if (!value || typeof value !== 'string') {
                return null;
            }

            const parts = value.split(',').map(item => Number(item.trim()));

            if (
                parts.length !== 2 ||
                !Number.isFinite(parts[0]) ||
                !Number.isFinite(parts[1]) ||
                Math.abs(parts[0]) > 90 ||
                Math.abs(parts[1]) > 180
            ) {
                return null;
            }

            return parts;
        }

        /**
         * Membuat peta lokasi absensi.
         */
        function createMap(elementId, location) {
            const element = document.getElementById(elementId);
            const coordinates = parseCoordinate(location);

            if (!element) {
                return;
            }

            if (!coordinates || typeof L === 'undefined') {
                element.innerHTML = `
                    <div class="rekap-map-invalid">
                        Koordinat GPS tidak tersedia.
                    </div>
                `;
                return;
            }

            // Hindari inisialisasi Leaflet dua kali.
            if (element._leaflet_id) {
                return;
            }

            const map = L.map(element, {
                zoomControl: false,
                scrollWheelZoom: false,
                dragging: false,
                doubleClickZoom: false,
                touchZoom: false,
                boxZoom: false,
                keyboard: false,
            }).setView(coordinates, 17);

            L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19,
                attribution: '&copy; OpenStreetMap',
            }).addTo(map);

            L.marker(coordinates).addTo(map);

            requestAnimationFrame(() => {
                map.invalidateSize();
            });
        }

        /**
         * Inisialisasi peta masuk.
         */
        createMap('rekapMapIn', locationIn);

        /**
         * Inisialisasi peta pulang jika tersedia.
         */
        if (locationOut) {
            createMap('rekapMapOut', locationOut);
        }

        /**
         * Inisialisasi GLightbox.
         */
        function initRekapLightbox() {
            const container = document.querySelector('.rekap-detail-page');

            if (!container || typeof window.GLightbox !== 'function') {
                return;
            }

            // Hancurkan instance lama.
            if (window.rekapLightbox) {
                window.rekapLightbox.destroy();
                window.rekapLightbox = null;
            }

            window.rekapLightbox = GLightbox({
                selector: '.rekap-detail-page .glightbox',
                openEffect: 'zoom',
                closeEffect: 'fade',
                zoomable: true,
                draggable: true,
                touchNavigation: true,
                keyboardNavigation: true,
                loop: false,
                autoplayVideos: false,
                preload: false,
            });
        }

        // Inisialisasi pertama.
        requestAnimationFrame(() => {
            requestAnimationFrame(initRekapLightbox);
        });

        // Navigasi Livewire.
        document.addEventListener('livewire:navigated', () => {
            requestAnimationFrame(() => {
                requestAnimationFrame(initRekapLightbox);
            });
        });
    })();
</script>
@endscript
