(() => {
    'use strict';

    let activeAbsensiCleanup = null;
    let restarting = false;

    const $ = (root, selector) => root?.querySelector(selector) ?? null;

    const setText = (element, value) => {
        if (element) element.textContent = value ?? '';
    };

    function restartAbsensi() {
        const root = document.getElementById('absensi-app');

        if (!root || restarting) return;

        restarting = true;

        if (activeAbsensiCleanup) {
            const cleanup = activeAbsensiCleanup;
            activeAbsensiCleanup = null;
            cleanup();
        }

        root.dataset.initialized = '0';

        requestAnimationFrame(() => {
            restarting = false;
            initializeAbsensi();
        });
    }

    function initializeAbsensi() {
        const root = document.getElementById('absensi-app');

        if (!root || root.dataset.initialized === '1') return;

        if (activeAbsensiCleanup) {
            const cleanup = activeAbsensiCleanup;
            activeAbsensiCleanup = null;
            cleanup();
        }

        const lifecycle = new AbortController();
        const signal = lifecycle.signal;
        const $root = selector => $(root, selector);

        let video = $root('#absensi-video');
        const canvas = $root('#absensi-canvas');
        const placeholder = $root('#camera-placeholder');

        const gpsStatus = $root('#gps-status');
        const gpsDistance = $root('#gps-distance');

        const cameraStatus = $root('#camera-status');
        const cameraDescription = $root('#camera-description');

        const submitButton = $root('#btn-submit');
        const submitLabel = $root('#submit-label');
        const feedback = $root('#absensi-feedback');

        const photoPreview = $root('#absensi-photo-preview');
        const photoStatus = $root('#photo-status');
        const cameraFrame = $root('#camera-frame');

        const captureButton = $root('#btn-capture');
        const retakeButton = $root('#btn-retake');

        const cameraStartButton = $root('#btn-camera-start');
        const cameraSwitchButton = $root('#btn-camera-switch');
        const cameraMirrorButton = $root('#btn-camera-mirror');

        const mapElement = $root('#absensi-map');
        const mapStatus = $root('#map-live-status');

        const modeDescription = $root('#selected-info span');
        const descriptionInput = $root('#absensi-keterangan');
        const descriptionWrap = $root('#keterangan-wrap');
        const characterCounter = $root('#keterangan-counter');

        const panel = {
            badge: $root('#absensi-overall-badge'),

            radius: $root('#absensi-radius-message'),
            radiusDetail: $root('#absensi-radius-detail'),

            schedule: $root('#absensi-schedule-message'),
            scheduleDetail: $root('#absensi-schedule-detail'),

            attendance: $root('#absensi-attendance-message'),
            attendanceDetail: $root('#absensi-attendance-detail'),

            summary: $root('#absensi-server-message'),
            summaryText: $root('#absensi-server-message-text'),
        };

        const officeLat = Number(root.dataset.officeLat);
        const officeLng = Number(root.dataset.officeLng);

        const endpoints = {
            init: root.dataset.initUrl,

            validateBerangkat: root.dataset.validateBerangkat,
            validatePulang: root.dataset.validatePulang,
            validateIjin: root.dataset.validateIjin,

            berangkat: root.dataset.submitBerangkat,
            pulang: root.dataset.submitPulang,
            ijin: root.dataset.submitIjin,
            dinasLuar: root.dataset.submitDinasLuar,
        };

        const csrf =
            document.querySelector('meta[name="csrf-token"]')?.content ?? '';

        const descriptions = {
            berangkat:
                'Pastikan Anda berada di area absensi sebelum mengirim Berangkat.',

            pulang:
                'Pastikan data absensi masuk Anda tersedia dan sudah memasuki waktu pulang.',

            ijin:
                'Pengajuan ijin wajib menyertakan foto dan keterangan.',

            'dinas-luar':
                'Pengajuan Dinas Luar wajib menyertakan foto dan keterangan.',
        };

        const labels = {
            berangkat: 'Kirim Absensi Berangkat',
            pulang: 'Kirim Absensi Pulang',
            ijin: 'Kirim Pengajuan Ijin',
            'dinas-luar': 'Kirim Pengajuan Dinas Luar',
        };

        const state = {
            mode: null,

            stream: null,
            cameraFacing: 'user',
            mirror: true,
            cameraReady: false,

            gpsReady: false,
            latitude: null,
            longitude: null,
            accuracy: null,
            distance: null,
            watchId: null,

            submitting: false,

            initLoaded: false,
            initLoading: false,
            initFailed: false,

            serverState: null,
            serverTimeOffset: 0,

            capturedImage: null,

            map: null,
            userMarker: null,
            accuracyCircle: null,
            officeMarker: null,
            officeCircle: null,
            hasCenteredOnUser: false,
        };

        let clockInterval = null;
        let pageHideHandler = null;
        let instanceActive = true;

        // Pengaman agar permintaan kamera lama tidak menimpa
        // permintaan kamera dari halaman / lifecycle yang baru.
        let cameraRequestId = 0;
        let cameraStarting = false;

        const initController = new AbortController();

        const required = [
            video,
            canvas,
            placeholder,
            gpsStatus,
            gpsDistance,
            cameraStatus,
            cameraDescription,
            submitButton,
            submitLabel,
            feedback,
            photoPreview,
            photoStatus,
            cameraFrame,
            captureButton,
            retakeButton,
            panel.badge,
            panel.radius,
            panel.radiusDetail,
            panel.schedule,
            panel.scheduleDetail,
            panel.attendance,
            panel.attendanceDetail,
            panel.summary,
            panel.summaryText,
        ];

        if (required.some(element => !element)) {
            console.error(
                'Absensi tidak dapat diinisialisasi: elemen HTML wajib tidak ditemukan.'
            );
            return;
        }

        root.dataset.initialized = '1';

        // =====================================================
        // CLEANUP LIFECYCLE
        // =====================================================

        function cleanup() {
            if (!instanceActive) return;

            instanceActive = false;

            // Batalkan seluruh proses permintaan kamera yang masih berjalan.
            cameraRequestId++;
            cameraStarting = false;

            lifecycle.abort();
            initController.abort();

            if (pageHideHandler) {
                window.removeEventListener(
                    'pagehide',
                    pageHideHandler
                );
            }

            if (clockInterval !== null) {
                clearInterval(clockInterval);
                clockInterval = null;
            }

            if (state.watchId !== null && navigator.geolocation) {
                navigator.geolocation.clearWatch(state.watchId);
                state.watchId = null;
            }

            // Lepaskan seluruh track kamera sebelum halaman ditinggalkan.
            if (state.stream) {
                state.stream.getTracks().forEach(track => {
                    try {
                        track.stop();
                    } catch (_) {}
                });

                state.stream = null;
            }

            state.cameraReady = false;

            try {
                video.pause();
                video.srcObject = null;
            } catch (_) {}

            state.capturedImage = null;

            cameraFrame.classList.remove('is-captured');

            placeholder.hidden = false;

            setText(cameraStatus, 'Belum aktif');
            setText(cameraDescription, 'Menunggu izin kamera');

            photoPreview.hidden = true;
            photoPreview.removeAttribute('src');

            setText(
                photoStatus,
                'Belum ada foto. Aktifkan kamera dan tekan tombol Jepret Foto.'
            );

            captureButton.disabled = true;
            retakeButton.hidden = true;

            if (state.map) {
                try {
                    state.map.off();
                    state.map.remove();
                } catch (error) {
                    console.warn(
                        'Gagal membersihkan peta Absensi:',
                        error
                    );
                }

                if (window.__eabsensiLeafletMap === state.map) {
                    window.__eabsensiLeafletMap = null;
                }

                state.map = null;
            }

            if (root.dataset.initialized === '1') {
                root.dataset.initialized = '0';
            }
        }

        // Cleanup didaftarkan sebelum GPS, kamera, dan Leaflet berjalan.
        activeAbsensiCleanup = cleanup;

        // =====================================================
        // FEEDBACK DAN ALERT
        // =====================================================

        function showFeedback(message, type = 'info') {
            feedback.hidden = false;
            feedback.className = `absensi-feedback is-${type}`;
            feedback.textContent = message;
        }

        function hideFeedback() {
            feedback.hidden = true;
            feedback.textContent = '';
        }

        function setMessage(message, type = 'info') {
            panel.summary.className =
                `absensi-message-summary is-${type}`;

            panel.summaryText.textContent = message;
        }

        function showAlert(response, type = 'warning') {
            if (typeof Swal === 'undefined') {
                alert(
                    response?.message ||
                    'Terjadi kendala pada proses absensi.'
                );

                return;
            }

            Swal.fire({
                icon: type,
                title: response?.title || 'Informasi Absensi',

                html: `
                    <div class="text-start">
                        <p>
                            ${response?.message || 'Terjadi kendala pada proses absensi.'}
                        </p>

                        ${
                            response?.detail
                                ? `<p>${response.detail}</p>`
                                : ''
                        }

                        ${
                            response?.remaining
                                ? `
                                    <div class="alert alert-info mb-0">
                                        ${response.remaining}
                                    </div>
                                `
                                : ''
                        }
                    </div>
                `,

                confirmButtonText: 'Mengerti',
                buttonsStyling: false,

                customClass: {
                    confirmButton: 'btn btn-primary',
                },
            });
        }

        /**
         * SweetAlert khusus untuk keberhasilan transaksi Absensi.
         */
        function showSuccessAbsensiAlert(result) {
            const action = result.action || state.mode;

            const configurations = {
                berangkat: {
                    icon: 'success',
                    title: 'Absensi Berangkat Berhasil!',
                    badge: 'ABSENSI MASUK TERCATAT',
                    color: '#16a34a',
                    emoji: '✓',
                },

                pulang: {
                    icon: 'success',
                    title: 'Absensi Pulang Berhasil!',
                    badge: 'ABSENSI PULANG TERCATAT',
                    color: '#2563eb',
                    emoji: '✓',
                },

                ijin: {
                    icon: 'success',
                    title: 'Pengajuan Ijin Berhasil!',
                    badge: 'PENGAJUAN IJIN TERSIMPAN',
                    color: '#7c3aed',
                    emoji: '✓',
                },

                'dinas-luar': {
                    icon: 'success',
                    title: 'Pengajuan Dinas Luar Berhasil!',
                    badge: 'DINAS LUAR TERCATAT',
                    color: '#0891b2',
                    emoji: '✓',
                },
            };

            const config = configurations[action] || configurations.berangkat;

            if (typeof Swal === 'undefined') {
                alert(result.message || config.title);
                return Promise.resolve();
            }

            const detail = result.detail || '';
            const message = result.message || config.title;
            const occurredAt = result.occurred_at || '';

            return Swal.fire({
                icon: config.icon,
                title: result.title || config.title,

                html: `
                    <div class="absensi-swal-content">

                        <div class="absensi-swal-success-icon"
                            style="--absensi-swal-accent: ${config.color}">
                            <span>${config.emoji}</span>
                        </div>

                        <div class="absensi-swal-badge"
                            style="--absensi-swal-accent: ${config.color}">
                            ${config.badge}
                        </div>

                        <p class="absensi-swal-message">
                            ${escapeHtml(message)}
                        </p>

                        ${
                            detail
                                ? `
                                    <div class="absensi-swal-detail">
                                        ${escapeHtml(detail)}
                                    </div>
                                `
                                : ''
                        }

                        ${
                            occurredAt
                                ? `
                                    <div class="absensi-swal-time">
                                        <i class="bi bi-clock"></i>
                                        ${escapeHtml(occurredAt)}
                                    </div>
                                `
                                : ''
                        }

                    </div>
                `,

                confirmButtonText: `
                    <i class="bi bi-check-circle me-1"></i>
                    Mengerti
                `,

                buttonsStyling: false,

                customClass: {
                    popup: 'absensi-swal-popup',
                    title: 'absensi-swal-title',
                    htmlContainer: 'absensi-swal-html',
                    confirmButton: 'absensi-swal-confirm',
                },

                showConfirmButton: true,
                allowOutsideClick: false,
                allowEscapeKey: true,
                heightAuto: false,
            });
        }

        /**
         * Escape HTML untuk mencegah konten respons server
         * diperlakukan sebagai markup HTML.
         */
        function escapeHtml(value) {
            return String(value ?? '').replace(/[&<>"']/g, character => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#039;',
            })[character]);
        }

        // =====================================================
        // HELPER
        // =====================================================

        function formatTime(value) {
            if (!value) return '-';

            const match = String(value).match(
                /(?:T|\s)(\d{2}:\d{2})/
            );

            return match ? `${match[1]} WIB` : String(value);
        }

        function formatDistance(value) {
            const distance = Number(value);

            if (!Number.isFinite(distance)) return '-';

            return distance > 1000
                ? `${(distance / 1000).toFixed(2).replace('.', ',')} km`
                : `${Math.round(distance)} meter`;
        }

        let lastAvailabilityMinute = null;

        function updateClock() {
            const clock = $root('#absensi-clock');

            const clockTime = new Date(
                Date.now() + (state.serverTimeOffset || 0)
            );

            if (clock) {
                clock.textContent =
                    clockTime.toLocaleTimeString('id-ID', {
                        hour12: false,
                        timeZone: 'Asia/Jakarta',
                    }) + ' WIB';
            }

            // Evaluasi ulang ketersediaan mode hanya setiap pergantian menit.
            const now = getJakartaNow();

            const minuteKey = `${now.dateKey}-${now.minutes}`;

            if (minuteKey !== lastAvailabilityMinute) {
                lastAvailabilityMinute = minuteKey;

                updateSubmitState();
            }
        }

        function calculateDistance(lat1, lng1, lat2, lng2) {
            const rad = value => value * Math.PI / 180;

            const dLat = rad(lat2 - lat1);
            const dLng = rad(lng2 - lng1);

            const a =
                Math.sin(dLat / 2) ** 2 +
                Math.cos(rad(lat1)) *
                Math.cos(rad(lat2)) *
                Math.sin(dLng / 2) ** 2;

            return Math.round(
                6371000 *
                2 *
                Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
            );
        }

        // =====================================================
        // LEAFLET MAP
        // =====================================================

        function initializeMap() {
            if (!mapElement) return;

            if (!window.L) {
                setText(mapStatus, 'PETA TIDAK TERSEDIA');

                showFeedback(
                    'Library peta Leaflet gagal dimuat. GPS dan validasi tetap dijalankan.',
                    'warning'
                );

                return;
            }

            try {
                // Bersihkan instance Leaflet lama.
                if (window.__eabsensiLeafletMap) {
                    try {
                        window.__eabsensiLeafletMap.off();
                        window.__eabsensiLeafletMap.remove();
                    } catch (_) {}

                    window.__eabsensiLeafletMap = null;
                }

                if (mapElement._leaflet_id) {
                    delete mapElement._leaflet_id;
                }

                state.map = L.map(mapElement, {
                    zoomControl: true,
                    scrollWheelZoom: false,
                    doubleClickZoom: false,
                    dragging: true,
                    tap: true,
                });

                window.__eabsensiLeafletMap = state.map;

                L.tileLayer(
                    'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
                    {
                        maxZoom: 20,
                        attribution: '&copy; OpenStreetMap contributors',
                    }
                ).addTo(state.map);

                if (
                    Number.isFinite(officeLat) &&
                    Number.isFinite(officeLng) &&
                    officeLat !== 0 &&
                    officeLng !== 0
                ) {
                    const office = [officeLat, officeLng];

                    state.officeMarker = L.marker(office)
                        .addTo(state.map)
                        .bindPopup(
                            '<strong>Lokasi Absensi Rumah Sakit</strong>'
                        );

                    state.officeCircle = L.circle(office, {
                        radius: 30,
                        color: '#dc2626',
                        weight: 2,
                        fillColor: '#ef4444',
                        fillOpacity: 0.13,
                    }).addTo(state.map);

                    state.map.setView(office, 17);
                } else {
                    state.map.setView(
                        [-7.677851, 110.839685],
                        17
                    );
                }

                state.map.whenReady(() => {
                    if (instanceActive && state.map) {
                        state.map.invalidateSize();
                    }
                });
            } catch (error) {
                console.error(
                    'Gagal menginisialisasi peta Absensi:',
                    error
                );

                try {
                    state.map?.remove();
                } catch (_) {}

                state.map = null;
                window.__eabsensiLeafletMap = null;

                setText(mapStatus, 'PETA TIDAK TERSEDIA');

                showFeedback(
                    'Peta lokasi tidak dapat dimuat. GPS dan validasi absensi tetap dijalankan.',
                    'warning'
                );
            }
        }

        function updateLiveMap() {
            if (
                !instanceActive ||
                !state.map ||
                state.latitude === null ||
                state.longitude === null
            ) {
                return;
            }

            const position = [
                state.latitude,
                state.longitude,
            ];

            try {
                if (!state.userMarker) {
                    const icon = L.divIcon({
                        className: 'absensi-user-marker',

                        html: `
                            <span class="absensi-user-marker-pulse"></span>
                            <span class="absensi-user-marker-dot"></span>
                        `,

                        iconSize: [26, 26],
                        iconAnchor: [13, 13],
                    });

                    state.userMarker = L.marker(position, {
                        icon,
                        zIndexOffset: 1000,
                    })
                        .addTo(state.map)
                        .bindPopup('<strong>Posisi GPS Anda</strong>');
                } else {
                    state.userMarker.setLatLng(position);
                }

                if (!state.accuracyCircle) {
                    state.accuracyCircle = L.circle(position, {
                        radius: Math.max(state.accuracy || 0, 5),
                        color: '#2563eb',
                        weight: 1,
                        fillColor: '#3b82f6',
                        fillOpacity: 0.10,
                    }).addTo(state.map);
                } else {
                    state.accuracyCircle.setLatLng(position);

                    state.accuracyCircle.setRadius(
                        Math.max(state.accuracy || 0, 5)
                    );
                }

                if (!state.hasCenteredOnUser) {
                    state.map.setView(position, 18);
                    state.hasCenteredOnUser = true;
                }

                if (mapStatus) {
                    mapStatus.innerHTML = '<span></span> GPS LIVE';
                }
            } catch (error) {
                console.warn(
                    'Gagal memperbarui peta GPS:',
                    error
                );

                setText(mapStatus, 'PETA TIDAK TERSEDIA');
            }
        }

        // =====================================================
        // STATUS ABSENSI
        // =====================================================

        function updateAbsensiStatus() {
            const data = state.serverState;

            // Status radius GPS.
            if (state.gpsReady) {
                setText(
                    panel.radius,
                    state.distance === null
                        ? 'Jarak belum diketahui'
                        : state.distance <= 30
                            ? 'Dalam radius absensi'
                            : 'Di luar radius absensi'
                );

                setText(
                    panel.radiusDetail,
                    state.distance === null
                        ? `Akurasi ±${Math.round(state.accuracy || 0)} meter`
                        : `${formatDistance(state.distance)} dari rumah sakit · Akurasi ±${Math.round(state.accuracy || 0)} meter`
                );
            } else {
                setText(panel.radius, 'GPS belum tersedia');
                setText(
                    panel.radiusDetail,
                    'Aktifkan izin lokasi perangkat'
                );
            }

            // Status loading server.
            if (state.initLoading) {
                setText(panel.badge, 'MEMUAT');
                setText(panel.schedule, 'Memeriksa jadwal...');
                setText(panel.scheduleDetail, 'Menghubungi server');
                setText(panel.attendance, 'Memeriksa absensi...');
                setText(
                    panel.attendanceDetail,
                    'Mengambil data kehadiran'
                );

                setMessage(
                    'Sedang memeriksa status absensi Anda...',
                    'info'
                );

                return;
            }

            // Status gagal mengambil data server.
            if (state.initFailed) {
                setText(panel.badge, 'GAGAL');
                setText(panel.schedule, 'Tidak dapat dimuat');
                setText(
                    panel.scheduleDetail,
                    'Periksa koneksi internet'
                );
                setText(panel.attendance, 'Tidak dapat dimuat');
                setText(
                    panel.attendanceDetail,
                    'Status belum dapat diverifikasi'
                );

                setMessage(
                    'Gagal mengambil status absensi dari server. Tekan Perbarui Lokasi GPS untuk mencoba kembali.',
                    'danger'
                );

                return;
            }

            if (!data) {
                setText(panel.badge, 'MENUNGGU');
                return;
            }

            // =====================================================
            // STATUS JADWAL DINAS
            // =====================================================

            const jadwal = data.jadwal;
            const shift = data.shift;

            const now = getJakartaNow();
            const dayNumber = Number(now.dateKey.slice(-2));
            const dayField = `tgl${dayNumber}`;

            // Kode jadwal khusus libur dan cuti.
            // Mengikuti mapping pada controller Absensi lama.
            const scheduleTypeMap = {
                L: 'Libur',
                C: 'Cuti Tahunan',
                CM: 'Cuti Melahirkan',
                CU: 'Cuti Umroh',
                CH: 'Cuti Haji',
                CD: 'Cuti di Luar Tanggungan',
            };

            const scheduleCode = jadwal?.[dayField]
                ? String(jadwal[dayField]).trim().toUpperCase()
                : null;

            const specialSchedule = scheduleTypeMap[scheduleCode] || null;

            // Shift 00:00 - 00:00 juga merupakan penanda libur.
            const zeroShift = Boolean(
                shift &&
                parseTimeMinutes(shift.berangkat) === 0 &&
                parseTimeMinutes(shift.pulang) === 0
            );

            // Pegawai benar-benar mempunyai shift kerja.
            const hasWorkingShift = Boolean(
                jadwal &&
                Number(jadwal.progress) === 3 &&
                shift &&
                !zeroShift &&
                parseTimeMinutes(shift.berangkat) !== null &&
                parseTimeMinutes(shift.pulang) !== null
            );

            // Status jadwal.
            if (!jadwal) {
                setText(panel.schedule, 'Jadwal tidak ditemukan');

                setText(
                    panel.scheduleDetail,
                    'Silakan hubungi Administrator Jadwal'
                );

            } else if (Number(jadwal.progress) === 2) {
                setText(panel.schedule, 'Menunggu validasi');

                setText(
                    panel.scheduleDetail,
                    'Jadwal belum divalidasi Kepegawaian'
                );

            } else if (Number(jadwal.progress) !== 3) {
                setText(
                    panel.schedule,
                    'Jadwal belum tersedia'
                );

                setText(
                    panel.scheduleDetail,
                    'Jadwal belum divalidasi atau diverifikasi'
                );

            } else if (specialSchedule || zeroShift) {
                const scheduleLabel = specialSchedule || 'Libur';

                setText(
                    panel.schedule,
                    `Jadwal Hari Ini adalah ${scheduleLabel}`
                );

                setText(
                    panel.scheduleDetail,
                    'Tidak ada kewajiban absensi shift hari ini'
                );

            } else if (hasWorkingShift) {
                setText(
                    panel.schedule,
                    shift.shift || 'Jadwal Shift'
                );

                setText(
                    panel.scheduleDetail,
                    `Masuk ${formatTime(shift.berangkat)} · Pulang ${formatTime(shift.pulang)}`
                );

            } else {
                setText(
                    panel.schedule,
                    'Tidak ada shift kerja'
                );

                setText(
                    panel.scheduleDetail,
                    'Hari ini tidak termasuk jadwal shift kerja'
                );
            }

            // =====================================================
            // STATUS KEHADIRAN
            // =====================================================

            const show = data.show;
            const showMalam = data.showMalam;
            const ijin = data.ijin;
            const oncall = data.oncall;

            const openToday = Boolean(
                show && !show.tgl_out
            );

            const completedToday = Boolean(
                show && show.tgl_out
            );

            const openOvernight = Boolean(
                showMalam && !showMalam.tgl_out
            );

            let attendanceDetail = '';

            if (ijin) {
                setText(
                    panel.attendance,
                    'Pengajuan izin tercatat'
                );

                attendanceDetail =
                    ijin.keterangan || 'Pengajuan izin sudah tersimpan';

            } else if (oncall) {
                setText(
                    panel.attendance,
                    'Absensi Dinas Luar tercatat'
                );

                attendanceDetail = oncall.tgl_in
                    ? `Waktu masuk ${formatTime(oncall.tgl_in)}`
                    : 'Data absensi Dinas Luar sudah ditemukan';

            } else if (openOvernight) {
                setText(
                    panel.attendance,
                    'Sudah masuk · Belum pulang'
                );

                attendanceDetail =
                    `Masuk ${formatTime(showMalam.tgl_in)} · Shift malam`;

            } else if (openToday) {
                setText(
                    panel.attendance,
                    'Sudah absen masuk'
                );

                attendanceDetail =
                    `Masuk ${formatTime(show.tgl_in)} · Belum absen pulang`;

            } else if (completedToday) {
                setText(
                    panel.attendance,
                    'Absensi hari ini selesai'
                );

                attendanceDetail =
                    `Masuk ${formatTime(show.tgl_in)} · Pulang ${formatTime(show.tgl_out)}`;

            } else if (specialSchedule || zeroShift) {
                // Libur dan cuti bukan berarti pegawai belum absen.
                setText(
                    panel.attendance,
                    `Tidak ada kewajiban absensi · ${specialSchedule || 'Libur'}`
                );

                attendanceDetail =
                    'Hari ini bukan hari kerja shift. Tidak diperlukan absensi.';

            } else if (!hasWorkingShift) {
                setText(
                    panel.attendance,
                    'Tidak ada jadwal absensi'
                );

                attendanceDetail =
                    'Hari ini tidak terdapat jadwal shift kerja.';

            } else {
                setText(
                    panel.attendance,
                    'Belum absen hari ini'
                );

                attendanceDetail =
                    'Jadwal shift tersedia, tetapi belum ditemukan data absensi masuk.';
            }

            setText(
                panel.attendanceDetail,
                attendanceDetail
            );

            // Pesan utama.
            setText(panel.badge, 'TERVERIFIKASI');

            if (!state.gpsReady) {
                setText(panel.badge, 'GPS');

                setMessage(
                    'Aktifkan GPS agar lokasi absensi dapat diverifikasi.',
                    'warning'
                );

                return;
            }

            if (
                ['berangkat', 'pulang'].includes(state.mode) &&
                state.distance !== null &&
                state.distance > 30
            ) {
                setText(panel.badge, 'DI LUAR RADIUS');

                setMessage(
                    `Lokasi Anda berjarak ${formatDistance(state.distance)} dari rumah sakit. Batas maksimal absensi adalah 30 meter.`,
                    'danger'
                );

                return;
            }

            if (Number(jadwal?.progress) === 2) {
                setText(panel.badge, 'MENUNGGU');

                setMessage(
                    'Jadwal Anda belum divalidasi oleh bagian Kepegawaian. Absensi belum dapat dilakukan.',
                    'warning'
                );

                return;
            }

            if (ijin || oncall) {
                setText(panel.badge, 'SUDAH TERCATAT');

                setMessage(
                    ijin
                        ? 'Pengajuan izin Anda sudah tercatat hari ini.'
                        : 'Data absensi Dinas Luar Anda sudah tercatat hari ini.',
                    'info'
                );

                return;
            }

            if (completedToday) {
                setText(panel.badge, 'SELESAI');

                setMessage(
                    'Anda sudah menyelesaikan absensi masuk dan pulang hari ini.',
                    'success'
                );

                return;
            }

            if (
                state.mode === 'pulang' &&
                !openToday &&
                !openOvernight
            ) {
                setText(panel.badge, 'BELUM MASUK');

                setMessage(
                    'Data absensi masuk yang dapat dipulangkan belum ditemukan.',
                    'warning'
                );

                return;
            }

            if (
                state.mode === 'berangkat' &&
                openToday
            ) {
                setText(panel.badge, 'SUDAH MASUK');

                setMessage(
                    'Anda sudah melakukan absensi masuk. Silakan gunakan menu Pulang ketika waktunya tiba.',
                    'info'
                );

                return;
            }

            if (!jadwal || !shift) {
                setText(panel.badge, 'JADWAL');

                setMessage(
                    'Jadwal atau referensi shift belum tersedia. Silakan hubungi Administrator Jadwal.',
                    'warning'
                );

                return;
            }

            if (
                state.mode === 'ijin' ||
                state.mode === 'dinas-luar'
            ) {
                setText(panel.badge, 'SIAP');

                setMessage(
                    'GPS aktif. Pengajuan ini tidak menggunakan batas radius 30 meter. Pastikan foto dan keterangan sudah tersedia.',
                    'success'
                );

                return;
            }

            if (
                state.mode === 'pulang' &&
                (openToday || openOvernight)
            ) {
                setText(panel.badge, 'SIAP PULANG');

                setMessage(
                    'Data absensi masuk ditemukan. Pastikan sudah berada dalam radius 30 meter untuk melanjutkan absensi pulang.',
                    'success'
                );

                return;
            }

            setText(panel.badge, 'SIAP');

            setMessage(
                'Status jadwal dan lokasi tersedia. Aktifkan kamera dan ambil foto untuk melanjutkan absensi.',
                'success'
            );
        }

        // =====================================================
        // STATUS DINAMIS TOMBOL ABSENSI
        // =====================================================

        /**
         * Mengambil waktu Jakarta berdasarkan waktu server.
         */
        function getJakartaNow() {
            const referenceTime = new Date(
                Date.now() + (state.serverTimeOffset || 0)
            );

            const parts = new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Asia/Jakarta',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                hourCycle: 'h23',
            }).formatToParts(referenceTime);

            const getPart = type =>
                parts.find(part => part.type === type)?.value ?? '00';

            const year = getPart('year');
            const month = getPart('month');
            const day = getPart('day');
            const hour = Number(getPart('hour'));
            const minute = Number(getPart('minute'));

            return {
                dateKey: `${year}-${month}-${day}`,
                minutes: (hour * 60) + minute,
            };
        }

        /**
         * Mengambil jam dan menit dari:
         * 08:00:00
         * 2026-12-14 08:00:00
         * 2026-12-14T08:00:00
         */
        function parseTimeMinutes(value) {
            if (!value) return null;

            const match = String(value).match(
                /(?:^|[T\s])(\d{1,2}):(\d{2})(?::\d{2})?/
            );

            if (!match) return null;

            const hour = Number(match[1]);
            const minute = Number(match[2]);

            if (
                !Number.isInteger(hour) ||
                !Number.isInteger(minute) ||
                hour < 0 ||
                hour > 23 ||
                minute < 0 ||
                minute > 59
            ) {
                return null;
            }

            return (hour * 60) + minute;
        }

        /**
         * Mengambil tanggal dari format datetime.
         */
        function parseDateKey(value) {
            if (!value) return null;

            const match = String(value).match(
                /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/
            );

            if (!match) return null;

            return [
                match[1],
                String(match[2]).padStart(2, '0'),
                String(match[3]).padStart(2, '0'),
            ].join('-');
        }

        /**
         * Menambahkan hari pada tanggal YYYY-MM-DD.
         */
        function addDateDays(dateKey, days) {
            if (!dateKey) return null;

            const [year, month, day] = dateKey
                .split('-')
                .map(Number);

            const date = new Date(
                Date.UTC(year, month - 1, day + days)
            );

            return date.toISOString().slice(0, 10);
        }

        /**
         * Memeriksa apakah waktu mulai shift sudah tercapai.
         */
        function isShiftStartReached(shift) {
            const startMinutes = parseTimeMinutes(
                shift?.berangkat
            );

            if (startMinutes === null) {
                return false;
            }

            const now = getJakartaNow();

            const shiftDate = parseDateKey(shift?.berangkat);

            if (shiftDate) {
                if (now.dateKey > shiftDate) return true;
                if (now.dateKey < shiftDate) return false;
            }

            return now.minutes >= startMinutes;
        }

        /**
         * Memeriksa apakah waktu pulang sudah tercapai.
         *
         * Mengutamakan ref_jam_pulang dan ref_jam_masuk
         * dari data absensi agar shift malam tetap benar.
         */
        function isPulangTimeReached(attendance, shift) {
            if (!attendance) return false;

            const startValue =
                attendance.ref_jam_masuk ||
                shift?.berangkat;

            const endValue =
                attendance.ref_jam_pulang ||
                shift?.pulang;

            const startMinutes = parseTimeMinutes(startValue);
            const endMinutes = parseTimeMinutes(endValue);

            if (endMinutes === null) {
                return false;
            }

            const now = getJakartaNow();

            // Jika ref_jam_pulang sudah berupa datetime,
            // gunakan tanggal yang disimpan oleh server.
            let endDate = parseDateKey(endValue);

            if (!endDate) {
                const attendanceDate =
                    parseDateKey(attendance.tgl_in) ||
                    now.dateKey;

                const overnight =
                    startMinutes !== null &&
                    endMinutes <= startMinutes;

                endDate = overnight
                    ? addDateDays(attendanceDate, 1)
                    : attendanceDate;
            }

            if (now.dateKey > endDate) {
                return true;
            }

            if (now.dateKey < endDate) {
                return false;
            }

            return now.minutes >= endMinutes;
        }

        /**
         * Menghitung ketersediaan setiap mode secara independen.
         *
         * true  = tombol tersedia / bisa dipilih
         * false = tombol disabled
         */
        function getModeAvailability() {
            const availability = {
                berangkat: false,
                pulang: false,
                ijin: false,
                'dinas-luar': false,
            };

            const data = state.serverState;

            if (!data) {
                return availability;
            }

            const jadwal = data.jadwal;
            const shift = data.shift;

            const show = data.show;
            const showMalam = data.showMalam;

            const ijin = data.ijin;

            // Mendukung beberapa kemungkinan nama properti
            // dari response server.
            const dinasLuar =
                data.dinasLuar ??
                data.dinas_luar ??
                data.oncall ??
                null;

            const openToday = Boolean(
                show && !show.tgl_out
            );

            const openOvernight = Boolean(
                showMalam && !showMalam.tgl_out
            );

            const completedToday = Boolean(
                show && show.tgl_out
            );

            const completedOvernight = Boolean(
                showMalam && showMalam.tgl_out
            );

            const openAttendance = Boolean(
                openToday || openOvernight
            );

            const completed = Boolean(
                completedToday || completedOvernight
            );

            const anyAttendance = Boolean(
                show ||
                showMalam ||
                ijin ||
                dinasLuar
            );

            // -------------------------------------------------
            // STATUS JADWAL
            // -------------------------------------------------

            if (
                !jadwal ||
                Number(jadwal.progress) !== 3
            ) {
                // Jadwal belum tersedia / belum divalidasi.
                // Pulang shift malam sebelumnya tetap menjadi
                // pengecualian jika masih ada transaksi terbuka.
            } else {
                const now = getJakartaNow();

                const dayNumber = Number(
                    now.dateKey.slice(-2)
                );

                const dayField = `tgl${dayNumber}`;

                const scheduleCode = String(
                    jadwal[dayField] ?? ''
                ).trim().toUpperCase();

                const specialScheduleCodes = [
                    'L',  // Libur
                    'C',  // Cuti Tahunan
                    'CM', // Cuti Melahirkan
                    'CU', // Cuti Umroh
                    'CH', // Cuti Haji
                    'CD', // Cuti di Luar Tanggungan
                ];

                const isSpecialSchedule =
                    specialScheduleCodes.includes(scheduleCode);

                const startMinutes = parseTimeMinutes(
                    shift?.berangkat
                );

                const endMinutes = parseTimeMinutes(
                    shift?.pulang
                );

                const zeroShift = Boolean(
                    startMinutes === 0 &&
                    endMinutes === 0
                );

                const hasWorkingShift = Boolean(
                    shift &&
                    startMinutes !== null &&
                    endMinutes !== null &&
                    !zeroShift
                );

                const approvedSchedule = Boolean(
                    !isSpecialSchedule &&
                    hasWorkingShift
                );

                const withinAbsensiRadius = Boolean(
                    state.distance !== null &&
                    Number.isFinite(Number(state.distance)) &&
                    Number(state.distance) <= 30
                );

                // -------------------------------------------------
                // BERANGKAT
                // -------------------------------------------------

                availability.berangkat = Boolean(
                    approvedSchedule &&
                    !anyAttendance &&
                    withinAbsensiRadius &&
                    isShiftStartReached(shift)
                );

                // -------------------------------------------------
                // IJIN
                // -------------------------------------------------

                availability.ijin = Boolean(
                    approvedSchedule &&
                    !anyAttendance
                );

                // -------------------------------------------------
                // DINAS LUAR
                // -------------------------------------------------

                availability['dinas-luar'] = Boolean(
                    approvedSchedule &&
                    !anyAttendance
                );

                // -------------------------------------------------
                // PULANG
                // -------------------------------------------------

                const activeAttendance = openToday
                    ? show
                    : openOvernight
                        ? showMalam
                        : null;

                availability.pulang = Boolean(
                    openAttendance &&
                    !completed &&
                    withinAbsensiRadius &&
                    isPulangTimeReached(
                        activeAttendance,
                        shift
                    )
                );
            }

            // -------------------------------------------------
            // KONDISI GLOBAL
            // -------------------------------------------------

            // Jadwal menunggu validasi tidak boleh digunakan.
            if (
                jadwal &&
                Number(jadwal.progress) === 2
            ) {
                return {
                    berangkat: false,
                    pulang: false,
                    ijin: false,
                    'dinas-luar': false,
                };
            }

            // Jika absensi sudah selesai, seluruh tombol dikunci.
            if (completed) {
                return {
                    berangkat: false,
                    pulang: false,
                    ijin: false,
                    'dinas-luar': false,
                };
            }

            // Jika sudah mengajukan Ijin atau Dinas Luar,
            // tidak boleh membuat transaksi lain.
            if (ijin || dinasLuar) {
                return {
                    berangkat: false,
                    pulang: false,
                    ijin: false,
                    'dinas-luar': false,
                };
            }

            return availability;
        }

        /**
         * Sinkronisasi status seluruh tombol.
         *
         * disabled:
         *   Ditentukan oleh ketersediaan masing-masing mode.
         *
         * active:
         *   Ditentukan hanya oleh state.mode.
         *
         * Pilihan manual Ijin dan Dinas Luar tidak boleh
         * ditimpa oleh pembaruan GPS atau jam.
         */
        function syncModeButtons() {
            const availability = getModeAvailability();

            const previousMode = state.mode;

            const canInteract = Boolean(
                !state.initLoading &&
                !state.initFailed &&
                !state.submitting
            );

            // -------------------------------------------------
            // VALIDASI MODE YANG SEDANG DIPILIH
            // -------------------------------------------------

            const currentModeAvailable = Boolean(
                state.mode &&
                availability[state.mode]
            );

            // Jika mode terpilih sudah tidak tersedia,
            // hapus pilihan tersebut.
            if (!currentModeAvailable) {
                if (availability.pulang) {
                    state.mode = 'pulang';

                } else if (availability.berangkat) {
                    state.mode = 'berangkat';

                } else {
                    // Jangan otomatis memilih Ijin/Dinas Luar.
                    // Keduanya harus dipilih secara manual.
                    state.mode = null;
                }
            }

            // -------------------------------------------------
            // SINKRONISASI SETIAP TOMBOL
            // -------------------------------------------------

            const buttons = root.querySelectorAll(
                '.absensi-mode[data-mode]'
            );

            buttons.forEach(button => {
                const mode = button.dataset.mode;

                const available = Boolean(
                    availability[mode]
                );

                // Disabled hanya berdasarkan ketersediaan
                // tombol tersebut dan kondisi proses global.
                const disabled = !available || !canInteract;

                // Active hanya satu tombol sesuai state.mode.
                const active = Boolean(
                    available &&
                    mode === state.mode
                );

                button.disabled = disabled;

                button.classList.toggle(
                    'active',
                    active
                );

                button.classList.toggle(
                    'is-available',
                    available
                );

                button.classList.toggle(
                    'is-disabled',
                    disabled
                );

                button.setAttribute(
                    'aria-pressed',
                    active ? 'true' : 'false'
                );

                button.setAttribute(
                    'aria-disabled',
                    disabled ? 'true' : 'false'
                );
            });

            // -------------------------------------------------
            // KETERANGAN MODE
            // -------------------------------------------------

            const needsDescription = [
                'ijin',
                'dinas-luar',
            ].includes(state.mode);

            if (descriptionWrap) {
                descriptionWrap.hidden = !needsDescription;
            }

            setText(
                modeDescription,
                descriptions[state.mode] || ''
            );

            if (!state.submitting && !state.initLoading) {
                setText(
                    submitLabel,
                    labels[state.mode] || 'Absensi Belum Tersedia'
                );
            }

            console.log('[ABSENSI MODE DEBUG]', {
                availability: getModeAvailability(),
                initLoading: state.initLoading,
                initFailed: state.initFailed,
                submitting: state.submitting,
                mode: state.mode,
            });

            return previousMode !== state.mode;
        }

        // =====================================================
        // VALIDASI MODE DAN TOMBOL SUBMIT
        // =====================================================
        function isModeAllowed(mode) {
            const availability = getModeAvailability();

            if (
                !mode ||
                !availability[mode] ||
                state.initLoading ||
                state.initFailed ||
                state.submitting
            ) {
                return false;
            }

            return true;
        }

        function updateSubmitState() {
            // Sinkronisasi seluruh tombol berdasarkan kondisi terbaru.
            const modeChanged = syncModeButtons();

            if (modeChanged) {
                updateAbsensiStatus();
            }

            const modeReady = isModeAllowed(state.mode);

            submitButton.disabled = !(
                state.gpsReady &&
                state.cameraReady &&
                state.capturedImage &&
                modeReady &&
                !state.submitting &&
                !state.initLoading &&
                !state.initFailed
            );

            captureButton.disabled =
                !state.cameraReady ||
                state.submitting ||
                Boolean(state.capturedImage);

            retakeButton.disabled = state.submitting;

            if (state.submitting) {
                submitLabel.textContent = 'Mengirim Absensi...';

            } else if (state.initLoading) {
                submitLabel.textContent = 'Memuat Status Absensi...';

            } else if (state.initFailed) {
                submitLabel.textContent = 'Gagal Memuat Status - Perbarui';

            } else if (!state.gpsReady) {
                submitLabel.textContent = 'Menunggu Lokasi GPS';

            } else if (!state.cameraReady) {
                submitLabel.textContent = 'Aktifkan Kamera Terlebih Dahulu';

            } else if (!state.capturedImage) {
                submitLabel.textContent = 'Jepret Foto Terlebih Dahulu';

            } else if (!state.serverState) {
                submitLabel.textContent = 'Status Absensi Belum Dimuat';

            } else if (!modeReady) {
                submitLabel.textContent = 'Absensi Belum Tersedia';

            } else {
                submitLabel.textContent = labels[state.mode];
            }
        }

        // =====================================================
        // FETCH STATUS SERVER
        // =====================================================

        async function refreshServerState() {
            if (
                !instanceActive ||
                !root.isConnected ||
                !state.gpsReady ||
                state.initLoading
            ) {
                return;
            }

            if (!endpoints.init) {
                state.initFailed = true;

                updateAbsensiStatus();
                updateSubmitState();

                return;
            }

            state.initLoading = true;
            state.initFailed = false;

            updateAbsensiStatus();
            updateSubmitState();

            try {
                const response = await fetch(endpoints.init, {
                    method: 'POST',
                    cache: 'no-store',
                    credentials: 'same-origin',
                    signal: initController.signal,

                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'X-CSRF-TOKEN': csrf,
                        'X-Requested-With': 'XMLHttpRequest',
                    },

                    body: JSON.stringify({
                        user: root.dataset.userId,
                        lokasi: `${state.latitude},${state.longitude}`,
                        latitude: state.latitude,
                        longitude: state.longitude,
                    }),
                });

                const result = await response.json();

                if (!instanceActive || !root.isConnected) {
                    return;
                }

                if (!response.ok) {
                    throw new Error(
                        result.message ||
                        `Gagal memuat status absensi (HTTP ${response.status}).`
                    );
                }

                // Simpan selisih waktu server dengan waktu perangkat.
                if (result.server_now) {
                    const serverTimestamp = Date.parse(result.server_now);

                    if (Number.isFinite(serverTimestamp)) {
                        state.serverTimeOffset =
                            serverTimestamp - Date.now();
                    }
                }

                // Simpan seluruh status absensi dari server.
                state.serverState = result;

                state.initLoaded = true;
                state.initFailed = false;

            } catch (error) {
                if (
                    !instanceActive ||
                    error.name === 'AbortError'
                ) {
                    return;
                }

                state.initFailed = true;

                showFeedback(
                    error.message || 'Gagal memuat status absensi.',
                    'error'
                );

            } finally {
                if (instanceActive && root.isConnected) {
                    state.initLoading = false;

                    updateAbsensiStatus();
                    updateSubmitState();
                }
            }
        }

        // =====================================================
        // GPS
        // =====================================================

        function updateGps(position) {
            if (!instanceActive || !root.isConnected) {
                return;
            }

            state.latitude = position.coords.latitude;
            state.longitude = position.coords.longitude;
            state.accuracy = position.coords.accuracy;

            state.gpsReady = true;

            state.distance =
                Number.isFinite(officeLat) &&
                Number.isFinite(officeLng) &&
                officeLat !== 0 &&
                officeLng !== 0
                    ? calculateDistance(
                        officeLat,
                        officeLng,
                        state.latitude,
                        state.longitude
                    )
                    : null;

            setText(gpsStatus, 'Lokasi ditemukan');

            setText(
                gpsDistance,
                state.distance !== null
                    ? `${state.distance} meter dari lokasi absensi · Akurasi ±${Math.round(state.accuracy)} m`
                    : `Akurasi ±${Math.round(state.accuracy)} meter`
            );

            // Jangan biarkan kegagalan peta menghentikan validasi GPS.
            updateAbsensiStatus();
            updateSubmitState();

            if (!state.initLoaded && !state.initLoading) {
                refreshServerState();
            }

            updateLiveMap();
        }

        function handleGpsError(error) {
            if (!instanceActive || !root.isConnected) {
                return;
            }

            state.gpsReady = false;

            state.latitude = null;
            state.longitude = null;
            state.accuracy = null;
            state.distance = null;

            const messages = {
                1: 'Izin lokasi ditolak. Aktifkan izin lokasi pada browser.',
                2: 'Lokasi belum dapat ditemukan. Periksa GPS perangkat.',
                3: 'Waktu pencarian lokasi habis. Coba perbarui GPS.',
            };

            setText(gpsStatus, 'GPS belum tersedia');

            setText(
                gpsDistance,
                messages[error?.code] || 'Terjadi masalah pada GPS.'
            );

            setText(mapStatus, 'GPS TIDAK AKTIF');

            updateAbsensiStatus();
            updateSubmitState();
        }

        function startGps() {
            if (!window.isSecureContext) {
                setText(gpsStatus, 'HTTPS diperlukan');

                setText(
                    gpsDistance,
                    'Kamera dan GPS memerlukan HTTPS atau localhost.'
                );

                return;
            }

            if (!navigator.geolocation) {
                setText(gpsStatus, 'Tidak didukung');

                setText(
                    gpsDistance,
                    'Browser tidak mendukung geolocation.'
                );

                return;
            }

            if (state.watchId !== null) {
                navigator.geolocation.clearWatch(state.watchId);
            }

            state.gpsReady = false;
            state.distance = null;

            setText(gpsStatus, 'Mencari lokasi...');

            setText(
                gpsDistance,
                'Menunggu koordinat GPS perangkat'
            );

            updateAbsensiStatus();
            updateSubmitState();

            state.watchId = navigator.geolocation.watchPosition(
                updateGps,
                handleGpsError,
                {
                    enableHighAccuracy: true,
                    maximumAge: 3000,
                    timeout: 20000,
                }
            );
        }

        // =====================================================
        // KAMERA
        // =====================================================
        function applyMirror() {
            video.style.transform =
                state.cameraFacing === 'user' && state.mirror
                    ? 'scaleX(-1)'
                    : 'none';
        }

        /**
         * Membuat elemen video baru.
         *
         * Penting untuk iOS WebKit:
         * elemen video lama bisa mengalami kerusakan rendering
         * setelah navigasi SPA meskipun MediaStream masih aktif.
         */
        function recreateCameraVideoElement() {
            const oldVideo = video;

            const newVideo = oldVideo.cloneNode(false);

            newVideo.removeAttribute('src');

            newVideo.autoplay = true;
            newVideo.muted = true;
            newVideo.playsInline = true;

            newVideo.setAttribute('autoplay', '');
            newVideo.setAttribute('muted', '');
            newVideo.setAttribute('playsinline', '');
            newVideo.setAttribute('webkit-playsinline', '');

            newVideo.setAttribute('aria-label', 'Live camera absensi');

            oldVideo.pause();

            oldVideo.srcObject = null;

            oldVideo.replaceWith(newVideo);

            // Perbarui referensi yang digunakan seluruh fungsi kamera.
            video = newVideo;

            return newVideo;
        }

        /**
         * Menunggu video benar-benar menghasilkan frame.
         * Tidak cukup hanya memeriksa stream.active.
         */
        function waitForVideoReady(timeout = 7000) {
            return new Promise((resolve, reject) => {
                let finished = false;

                const timer = setTimeout(() => {
                    finish(
                        new Error(
                            'Kamera aktif tetapi preview belum menghasilkan gambar.'
                        )
                    );
                }, timeout);

                function cleanupListeners() {
                    clearTimeout(timer);

                    video.removeEventListener('loadedmetadata', check);
                    video.removeEventListener('loadeddata', check);
                    video.removeEventListener('canplay', check);
                    video.removeEventListener('playing', check);
                }

                function finish(error = null) {
                    if (finished) return;

                    finished = true;

                    cleanupListeners();

                    if (error) {
                        reject(error);
                    } else {
                        resolve(true);
                    }
                }

                function check() {
                    if (
                        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
                        video.videoWidth > 0 &&
                        video.videoHeight > 0
                    ) {
                        finish();
                    }
                }

                video.addEventListener('loadedmetadata', check);
                video.addEventListener('loadeddata', check);
                video.addEventListener('canplay', check);
                video.addEventListener('playing', check);

                check();
            });
        }

        /**
         * Memasang stream kamera ke elemen video.
         *
         * Menggunakan workaround WebKit:
         * detach srcObject -> tunggu -> attach kembali -> play.
         */
        async function attachCameraStream(stream) {
            if (!stream || !stream.active) {
                throw new Error('Stream kamera tidak aktif.');
            }

            const track = stream.getVideoTracks()[0];

            if (!track || track.readyState !== 'live') {
                throw new Error('Track kamera tidak tersedia.');
            }

            video.autoplay = true;
            video.muted = true;
            video.playsInline = true;

            video.setAttribute('autoplay', '');
            video.setAttribute('muted', '');
            video.setAttribute('playsinline', '');
            video.setAttribute('webkit-playsinline', '');

            // Lepaskan koneksi video sebelumnya.
            try {
                video.pause();
                video.srcObject = null;
            } catch (_) {}

            // Beri waktu WebKit membersihkan video rendering layer.
            await new Promise(resolve => setTimeout(resolve, 120));

            // Pasang kembali stream.
            video.srcObject = stream;

            // Muted + playsinline memungkinkan inline autoplay.
            await video.play();

            // Pastikan sudah menghasilkan frame sungguhan.
            await waitForVideoReady(7000);

            if (
                !stream.active ||
                track.readyState !== 'live' ||
                video.videoWidth <= 0 ||
                video.videoHeight <= 0
            ) {
                throw new Error(
                    'Kamera berhasil diakses tetapi gambar belum tersedia.'
                );
            }

            return true;
        }

        function waitForVideoReady(timeout = 10000) {
            return new Promise((resolve, reject) => {
                let finished = false;

                const cleanupListeners = () => {
                    clearTimeout(timer);

                    video.removeEventListener('loadedmetadata', check);
                    video.removeEventListener('loadeddata', check);
                    video.removeEventListener('canplay', check);
                    video.removeEventListener('playing', check);
                };

                const finish = error => {
                    if (finished) return;

                    finished = true;
                    cleanupListeners();

                    if (error) {
                        reject(error);
                    } else {
                        resolve(true);
                    }
                };

                const check = () => {
                    if (
                        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
                        video.videoWidth > 0 &&
                        video.videoHeight > 0
                    ) {
                        finish();
                    }
                };

                const timer = setTimeout(() => {
                    finish(
                        new Error(
                            'Kamera sudah memberikan stream, tetapi video tidak menghasilkan gambar. Silakan aktifkan kamera kembali.'
                        )
                    );
                }, timeout);

                video.addEventListener('loadedmetadata', check);
                video.addEventListener('loadeddata', check);
                video.addEventListener('canplay', check);
                video.addEventListener('playing', check);

                check();
            });
        }

        async function attachCameraStream(stream) {
            if (!stream || !stream.active) {
                throw new Error('Stream kamera tidak aktif.');
            }

            const track = stream.getVideoTracks()[0];

            if (!track || track.readyState !== 'live') {
                throw new Error('Track video kamera tidak tersedia.');
            }

            // Pastikan atribut video sesuai kebutuhan Safari iOS.
            video.autoplay = true;
            video.muted = true;
            video.playsInline = true;

            video.setAttribute('autoplay', '');
            video.setAttribute('muted', '');
            video.setAttribute('playsinline', '');
            video.setAttribute('webkit-playsinline', '');

            // Jangan panggil video.load() setelah memasang stream.
            video.srcObject = stream;

            // Tunggu video mendapatkan metadata dan frame.
            await video.play();

            await waitForVideoReady(10000);

            if (
                !stream.active ||
                track.readyState !== 'live' ||
                video.videoWidth <= 0 ||
                video.videoHeight <= 0
            ) {
                throw new Error(
                    'Kamera berhasil diakses, tetapi gambar live camera belum tersedia.'
                );
            }
        }

        function stopCamera() {
            // Batalkan proses kamera yang sebelumnya berjalan.
            cameraRequestId++;
            cameraStarting = false;

            const oldStream = state.stream;

            state.stream = null;
            state.cameraReady = false;

            if (oldStream) {
                oldStream.getTracks().forEach(track => {
                    try {
                        track.stop();
                    } catch (_) {}
                });
            }

            try {
                video.pause();
                video.srcObject = null;
            } catch (_) {}

            placeholder.hidden = false;

            setText(cameraStatus, 'Belum aktif');
            setText(cameraDescription, 'Menunggu izin kamera');

            if (cameraSwitchButton) {
                cameraSwitchButton.disabled = true;
            }

            if (cameraMirrorButton) {
                cameraMirrorButton.disabled = true;
            }

            updateSubmitState();
        }

        async function startCamera() {
            if (cameraStarting) {
                return;
            }

            if (!instanceActive || !root.isConnected) {
                return;
            }

            if (!window.isSecureContext) {
                showFeedback(
                    'Kamera memerlukan HTTPS atau localhost.',
                    'error'
                );

                return;
            }

            if (!navigator.mediaDevices?.getUserMedia) {
                showFeedback(
                    'Browser tidak mendukung akses kamera.',
                    'error'
                );

                return;
            }

            // Hentikan stream sebelumnya jika ada.
            const previousStream = state.stream;

            state.stream = null;
            state.cameraReady = false;

            if (previousStream) {
                previousStream.getTracks().forEach(track => {
                    try {
                        track.stop();
                    } catch (_) {}
                });
            }

            try {
                video.pause();
                video.srcObject = null;
            } catch (_) {}

            // Buat identitas request baru.
            const requestId = ++cameraRequestId;

            cameraStarting = true;

            if (cameraStartButton) {
                cameraStartButton.disabled = true;
            }

            placeholder.hidden = false;

            setText(cameraStatus, 'Mengaktifkan...');
            setText(
                cameraDescription,
                'Meminta izin kamera perangkat...'
            );

            updateSubmitState();

            try {
                // Selalu gunakan elemen video baru setiap aktivasi.
                // Ini mencegah penggunaan rendering layer WebKit yang lama.
                recreateCameraVideoElement();

                /*
                * PENTING:
                * getUserMedia dipanggil langsung dari event klik.
                * Jangan tambahkan setTimeout, requestAnimationFrame,
                * atau await jeda sebelum pemanggilan ini.
                */
                const cameraPromise =
                    navigator.mediaDevices.getUserMedia({
                        audio: false,

                        video: {
                            facingMode: {
                                ideal: state.cameraFacing,
                            },

                            width: {
                                ideal: 1280,
                            },

                            height: {
                                ideal: 720,
                            },
                        },
                    });

                const stream = await cameraPromise;

                // Halaman mungkin sudah ditinggalkan saat izin diproses.
                if (
                    !instanceActive ||
                    !root.isConnected ||
                    requestId !== cameraRequestId
                ) {
                    stream.getTracks().forEach(track => {
                        try {
                            track.stop();
                        } catch (_) {}
                    });

                    return;
                }

                state.stream = stream;

                // =====================================================
                // TAHAP 1: AKTIFKAN PREVIEW NORMAL
                // =====================================================

                try {
                    await attachCameraStream(stream);

                } catch (firstError) {

                    console.warn(
                        '[Camera] Aktivasi pertama gagal. Menjalankan recovery WebKit.',
                        firstError
                    );

                    // Pastikan halaman dan request masih valid.
                    if (
                        !instanceActive ||
                        !root.isConnected ||
                        requestId !== cameraRequestId
                    ) {
                        throw firstError;
                    }

                    const track = stream.getVideoTracks()[0];

                    if (!stream.active || !track || track.readyState !== 'live') {
                        throw firstError;
                    }

                    // =================================================
                    // TAHAP 2: BUAT ULANG VIDEO RENDERING LAYER
                    // =================================================

                    recreateCameraVideoElement();

                    await attachCameraStream(stream);

                    console.info(
                        '[Camera] Preview berhasil dipulihkan melalui recovery.'
                    );
                }

                // Periksa ulang setelah proses video selesai.
                if (
                    !instanceActive ||
                    !root.isConnected ||
                    requestId !== cameraRequestId
                ) {
                    stream.getTracks().forEach(track => {
                        try {
                            track.stop();
                        } catch (_) {}
                    });

                    if (state.stream === stream) {
                        state.stream = null;
                    }

                    return;
                }

                applyMirror();

                state.cameraReady = true;
                placeholder.hidden = true;

                setText(cameraStatus, 'Aktif');

                setText(
                    cameraDescription,
                    state.cameraFacing === 'user'
                        ? 'Kamera depan'
                        : 'Kamera belakang'
                );

                if (cameraSwitchButton) {
                    cameraSwitchButton.disabled = false;
                }

                if (cameraMirrorButton) {
                    cameraMirrorButton.disabled = false;
                }

                hideFeedback();

                updateSubmitState();

                console.info('Kamera berhasil diaktifkan:', {
                    facingMode: state.cameraFacing,
                    width: video.videoWidth,
                    height: video.videoHeight,
                    trackSettings: stream.getVideoTracks()[0]?.getSettings()
                });

            } catch (error) {
                if (
                    !instanceActive ||
                    !root.isConnected ||
                    requestId !== cameraRequestId
                ) {
                    return;
                }

                state.cameraReady = false;

                if (state.stream) {
                    state.stream.getTracks().forEach(track => {
                        try {
                            track.stop();
                        } catch (_) {}
                    });
                }

                state.stream = null;

                try {
                    video.pause();
                    video.srcObject = null;
                } catch (_) {}

                placeholder.hidden = false;

                setText(cameraStatus, 'Tidak aktif');
                setText(cameraDescription, 'Kamera gagal diaktifkan.');

                const errors = {
                    NotAllowedError:
                        'Izin kamera ditolak. Periksa pengaturan izin kamera browser.',

                    PermissionDeniedError:
                        'Browser tidak mengizinkan akses kamera.',

                    NotFoundError:
                        'Perangkat tidak memiliki kamera yang dapat digunakan.',

                    NotReadableError:
                        'Kamera sedang digunakan aplikasi lain atau belum siap digunakan. Tutup aplikasi kamera lain dan coba kembali.',

                    OverconstrainedError:
                        'Konfigurasi kamera tidak didukung perangkat.',

                    AbortError:
                        'Proses aktivasi kamera terganggu. Silakan coba kembali.',

                    SecurityError:
                        'Akses kamera memerlukan koneksi HTTPS.',

                    InvalidStateError:
                        'Halaman belum siap mengakses kamera.'
                };

                showFeedback(
                    errors[error.name] ||
                    error.message ||
                    'Tidak dapat mengaktifkan kamera.',
                    'error'
                );

                console.error('Kesalahan kamera:', {
                    name: error.name,
                    message: error.message,
                    error
                });

                updateSubmitState();

            } finally {
                if (requestId === cameraRequestId) {
                    cameraStarting = false;

                    if (cameraStartButton) {
                        cameraStartButton.disabled = false;
                    }

                    updateSubmitState();
                }
            }
        }

        // =====================================================
        // FOTO
        // =====================================================

        function capturePhoto() {
            if (
                !state.cameraReady ||
                !video.videoWidth ||
                !video.videoHeight
            ) {
                throw new Error(
                    'Kamera belum siap. Aktifkan kamera terlebih dahulu.'
                );
            }

            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;

            const context = canvas.getContext('2d');

            if (!context) {
                throw new Error(
                    'Browser tidak dapat memproses foto.'
                );
            }

            if (
                state.cameraFacing === 'user' &&
                state.mirror
            ) {
                context.translate(canvas.width, 0);
                context.scale(-1, 1);
            }

            context.drawImage(
                video,
                0,
                0,
                canvas.width,
                canvas.height
            );

            return canvas.toDataURL('image/jpeg', 0.90);
        }

        function takePhoto() {
            if (!state.cameraReady) {
                showFeedback(
                    'Aktifkan kamera terlebih dahulu.',
                    'warning'
                );

                return;
            }

            try {
                state.capturedImage = capturePhoto();

                photoPreview.src = state.capturedImage;
                photoPreview.hidden = false;

                cameraFrame.classList.add('is-captured');

                captureButton.hidden = true;
                retakeButton.hidden = false;

                photoStatus.textContent =
                    'Foto berhasil diambil. Periksa hasil foto sebelum mengirim absensi.';

                photoStatus.classList.add('is-ready');

                updateSubmitState();
                hideFeedback();

            } catch (error) {
                showFeedback(error.message, 'error');
            }
        }

        function retakePhoto() {
            state.capturedImage = null;

            photoPreview.removeAttribute('src');
            photoPreview.hidden = true;

            cameraFrame.classList.remove('is-captured');

            captureButton.hidden = false;
            retakeButton.hidden = true;

            photoStatus.textContent =
                'Silakan ambil foto kembali.';

            photoStatus.classList.remove('is-ready');

            updateSubmitState();
        }

        async function switchCamera() {
            if (cameraStarting) {
                return;
            }

            state.cameraFacing =
                state.cameraFacing === 'user'
                    ? 'environment'
                    : 'user';

            await startCamera();
        }

        // =====================================================
        // MODE ABSENSI
        // =====================================================
        function updateMode(mode) {
            if (!Object.prototype.hasOwnProperty.call(labels, mode)) {
                return;
            }

            const button = root.querySelector(
                `.absensi-mode[data-mode="${mode}"]`
            );

            if (!button || button.disabled) {
                return;
            }

            const availability = getModeAvailability();

            if (!availability[mode]) {
                syncModeButtons();
                updateSubmitState();
                return;
            }

            if (state.mode === mode) {
                return;
            }

            // Simpan pilihan pengguna.
            state.mode = mode;

            // Sinkronisasi hanya tampilan dan status tombol.
            syncModeButtons();

            hideFeedback();

            updateAbsensiStatus();
            updateSubmitState();
        }

        // =====================================================
        // VALIDASI DAN SUBMIT
        // =====================================================

        async function requestValidation() {
            const url =
                state.mode === 'berangkat'
                    ? endpoints.validateBerangkat
                    : state.mode === 'pulang'
                        ? endpoints.validatePulang
                        : endpoints.validateIjin;

            if (!url) {
                throw new Error(
                    'URL validasi absensi tidak ditemukan.'
                );
            }

            const response = await fetch(url, {
                method: 'GET',
                cache: 'no-store',
                credentials: 'same-origin',
                signal,

                headers: {
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': csrf,
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });

            const result = await response.json();

            if (!response.ok || result.code !== 200) {
                setMessage(
                    result.message ||
                    'Validasi absensi tidak berhasil.',
                    'warning'
                );

                showAlert(result, 'warning');

                return false;
            }

            return true;
        }

        async function submitAttendance() {
            if (state.submitting) return;

            if (!isModeAllowed(state.mode)) {
                showFeedback(
                    'Jenis absensi ini belum dapat dilakukan berdasarkan status jadwal atau absensi Anda hari ini.',
                    'warning'
                );

                return;
            }

            if (
                !state.gpsReady ||
                !state.cameraReady ||
                !state.capturedImage
            ) {
                showFeedback(
                    'Pastikan GPS aktif, kamera sudah digunakan, dan foto sudah diambil.',
                    'warning'
                );

                return;
            }

            const description =
                descriptionInput?.value.trim() ?? '';

            if (
                (state.mode === 'ijin' ||
                    state.mode === 'dinas-luar') &&
                description.length < 3
            ) {
                showFeedback(
                    'Keterangan wajib diisi minimal 3 karakter.',
                    'warning'
                );

                descriptionInput?.focus();

                return;
            }

            if (
                ['berangkat', 'pulang'].includes(state.mode) &&
                (
                    state.distance === null ||
                    state.distance > 30
                )
            ) {
                showFeedback(
                    'Lokasi harus berada dalam radius maksimal 30 meter dari rumah sakit.',
                    'error'
                );

                return;
            }

            const url =
                state.mode === 'berangkat'
                    ? endpoints.berangkat
                    : state.mode === 'pulang'
                        ? endpoints.pulang
                        : state.mode === 'ijin'
                            ? endpoints.ijin
                            : endpoints.dinasLuar;

            if (!url) {
                showFeedback(
                    'URL pengiriman absensi tidak ditemukan.',
                    'error'
                );

                return;
            }

            state.submitting = true;
            updateSubmitState();

            try {
                const valid = await requestValidation();

                if (!valid || !instanceActive) {
                    return;
                }

                const response = await fetch(url, {
                    method: 'POST',
                    cache: 'no-store',
                    credentials: 'same-origin',
                    signal,

                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'X-CSRF-TOKEN': csrf,
                        'X-Requested-With': 'XMLHttpRequest',
                    },

                    body: JSON.stringify({
                        image: state.capturedImage,
                        latitude: state.latitude,
                        longitude: state.longitude,
                        keterangan: description,
                        is_fake_gps: 0,
                    }),
                });

                const result = await response.json();

                if (!response.ok || Number(result.code) !== 200) {
                    setMessage(
                        result.message || 'Absensi gagal diproses.',
                        'danger'
                    );

                    showAlert(result, 'warning');

                    return;
                }

                // Pastikan jenis aksi sesuai respons server.
                const successAction = result.action || state.mode;

                console.info('Absensi berhasil:', {
                    action: successAction,
                    response: result,
                });

                // Bersihkan keterangan setelah transaksi berhasil.
                if (descriptionInput) {
                    descriptionInput.value = '';
                }

                setText(characterCounter, '0 / 1000 karakter');

                // Bersihkan foto yang sudah berhasil dikirim.
                state.capturedImage = null;

                photoPreview.hidden = true;
                photoPreview.removeAttribute('src');

                cameraFrame.classList.remove('is-captured');

                captureButton.hidden = false;
                retakeButton.hidden = true;

                photoStatus.classList.remove('is-ready');

                photoStatus.textContent =
                    'Absensi berhasil dikirim. Ambil foto kembali jika diperlukan.';

                // Matikan kamera setelah transaksi berhasil.
                stopCamera();

                // Ambil kembali status terbaru dari server.
                state.initLoaded = false;
                state.initFailed = false;

                await refreshServerState();

                if (!instanceActive) return;

                // Pertahankan pesan keberhasilan di ringkasan halaman.
                setMessage(
                    result.message || 'Transaksi absensi berhasil disimpan.',
                    'success'
                );

                showFeedback(
                    result.message || 'Transaksi absensi berhasil disimpan.',
                    'success'
                );

                // Tampilkan Swal berdasarkan aksi yang dikonfirmasi controller.
                await showSuccessAbsensiAlert({
                    ...result,
                    action: successAction,
                });

            } catch (error) {
                if (
                    error.name !== 'AbortError' &&
                    instanceActive
                ) {
                    showFeedback(
                        error.message ||
                        'Terjadi kesalahan saat mengirim absensi.',
                        'error'
                    );

                    setMessage(
                        error.message ||
                        'Terjadi kesalahan saat mengirim absensi.',
                        'danger'
                    );
                }

            } finally {
                if (instanceActive) {
                    state.submitting = false;
                    updateAbsensiStatus();
                    updateSubmitState();
                }
            }
        }

        // =====================================================
        // RESET UI
        // =====================================================

        function resetInitialUI() {
            state.mode = 'berangkat';

            state.gpsReady = false;
            state.latitude = null;
            state.longitude = null;
            state.accuracy = null;
            state.distance = null;

            state.serverState = null;
            state.serverTimeOffset = 0;

            state.initLoaded = false;
            state.initLoading = false;
            state.initFailed = false;

            state.capturedImage = null;

            setText(panel.badge, 'MEMUAT');

            setText(panel.radius, 'Menunggu GPS...');
            setText(panel.radiusDetail, 'Batas absensi 30 meter');

            setText(panel.schedule, 'Memuat jadwal...');
            setText(
                panel.scheduleDetail,
                'Memeriksa jadwal hari ini'
            );

            setText(panel.attendance, 'Memuat status...');
            setText(
                panel.attendanceDetail,
                'Memeriksa riwayat absensi hari ini'
            );

            setMessage(
                'Sedang memeriksa status absensi Anda...',
                'info'
            );

            setText(gpsStatus, 'Mencari lokasi...');
            setText(
                gpsDistance,
                'Menunggu koordinat GPS perangkat'
            );

            setText(cameraStatus, 'Belum aktif');
            setText(cameraDescription, 'Menunggu izin kamera');

            placeholder.hidden = false;

            photoPreview.hidden = true;
            photoPreview.removeAttribute('src');

            photoStatus.textContent =
                'Belum ada foto. Aktifkan kamera dan tekan tombol Jepret Foto.';

            photoStatus.classList.remove('is-ready');

            cameraFrame.classList.remove('is-captured');

            captureButton.hidden = false;
            captureButton.disabled = true;

            retakeButton.hidden = true;

            if (descriptionInput) {
                descriptionInput.value = '';
            }

            setText(
                characterCounter,
                '0 / 1000 karakter'
            );

            updateMode('berangkat');

            submitButton.disabled = true;
        }

        // =====================================================
        // INISIALISASI HALAMAN
        // =====================================================

        resetInitialUI();

        initializeMap();

        updateClock();

        clockInterval = window.setInterval(() => {
            if (instanceActive && root.isConnected) {
                updateClock();
            }
        }, 1000);

        // Pilihan mode absensi.
        root.querySelectorAll('[data-mode]').forEach(button => {
            button.addEventListener(
                'click',
                event => {
                    // Pengamanan tambahan.
                    if (button.disabled) {
                        event.preventDefault();
                        event.stopImmediatePropagation();
                        return;
                    }

                    updateMode(button.dataset.mode);
                },
                { signal }
            );
        });

        // Tombol kamera.
        cameraStartButton?.addEventListener(
            'click',
            startCamera,
            { signal }
        );

        cameraSwitchButton?.addEventListener(
            'click',
            switchCamera,
            { signal }
        );

        cameraMirrorButton?.addEventListener(
            'click',
            () => {
                state.mirror = !state.mirror;
                applyMirror();
            },
            { signal }
        );

        // Tombol foto.
        captureButton.addEventListener(
            'click',
            takePhoto,
            { signal }
        );

        retakeButton.addEventListener(
            'click',
            retakePhoto,
            { signal }
        );

        // Tombol submit.
        submitButton.addEventListener(
            'click',
            submitAttendance,
            { signal }
        );

        // Tombol refresh menjalankan ulang seluruh lifecycle.
        $root('#btn-refresh')?.addEventListener(
            'click',
            restartAbsensi,
            { signal }
        );

        // Tombol refresh GPS jika tersedia.
        $root('#btn-gps-refresh')?.addEventListener(
            'click',
            () => {
                state.initLoaded = false;
                state.initFailed = false;

                startGps();
            },
            { signal }
        );

        // Penghitung karakter keterangan.
        descriptionInput?.addEventListener(
            'input',
            event => {
                setText(
                    characterCounter,
                    `${event.target.value.length} / 1000 karakter`
                );
            },
            { signal }
        );

        // Recovery kamera ketika aplikasi kembali terlihat.
        document.addEventListener(
            'visibilitychange',
            async () => {
                if (
                    !instanceActive ||
                    document.visibilityState !== 'visible' ||
                    !state.stream ||
                    !state.cameraReady
                ) {
                    return;
                }

                const track = state.stream.getVideoTracks()[0];

                if (!track || track.readyState !== 'live') {
                    return;
                }

                if (
                    video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
                    !video.videoWidth ||
                    !video.videoHeight
                ) {
                    try {
                        await attachCameraStream(state.stream);

                        if (instanceActive) {
                            applyMirror();
                        }
                    } catch (error) {
                        if (instanceActive) {
                            setText(
                                cameraStatus,
                                'Preview terganggu'
                            );

                            setText(
                                cameraDescription,
                                'Aktifkan ulang kamera untuk melanjutkan.'
                            );

                            updateSubmitState();
                        }
                    }
                }
            },
            { signal }
        );

        // Cleanup ketika browser meninggalkan halaman.
        pageHideHandler = () => {
            if (activeAbsensiCleanup === cleanup) {
                activeAbsensiCleanup = null;
                cleanup();
            }
        };

        window.addEventListener(
            'pagehide',
            pageHideHandler,
            { once: true }
        );

        // Jalankan GPS setelah semua listener dan cleanup siap.
        startGps();

        updateAbsensiStatus();
        updateSubmitState();
    }

    // =========================================================
    // INITIAL PAGE LOAD
    // =========================================================

    if (document.readyState === 'loading') {
        document.addEventListener(
            'DOMContentLoaded',
            initializeAbsensi,
            { once: true }
        );
    } else {
        initializeAbsensi();
    }

    // =========================================================
    // LIVEWIRE NAVIGATION
    // =========================================================

    document.addEventListener('livewire:navigating', () => {
        if (activeAbsensiCleanup) {
            const cleanup = activeAbsensiCleanup;

            activeAbsensiCleanup = null;

            cleanup();
        }
    });

    document.addEventListener(
        'livewire:navigated',
        initializeAbsensi
    );

})();
