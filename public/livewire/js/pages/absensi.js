(() => {
    'use strict';

    // Menyimpan cleanup instance Absensi yang sedang aktif.
    let activeAbsensiCleanup = null;

    function initializeAbsensi() {

        const root = document.getElementById('absensi-app');

        if (!root) {
            return;
        }

        // Jangan inisialisasi ulang instance yang memang masih aktif.
        if (root.dataset.initialized === '1') {
            return;
        }

        // Bersihkan instance sebelumnya jika Livewire mengembalikan DOM lain.
        if (activeAbsensiCleanup) {
            activeAbsensiCleanup();
            activeAbsensiCleanup = null;
        }

        root.dataset.initialized = '1';

        // Semua listener halaman ini bisa dilepas saat navigasi Livewire.
        const lifecycleController = new AbortController();
        const lifecycleSignal = lifecycleController.signal;

        const $ = (selector) => root.querySelector(selector);

        const video = $('#absensi-video');
        const canvas = $('#absensi-canvas');
        const placeholder = $('#camera-placeholder');

        const gpsStatus = $('#gps-status');
        const gpsDistance = $('#gps-distance');
        const cameraStatus = $('#camera-status');
        const cameraDescription = $('#camera-description');

        const submitButton = $('#btn-submit');
        const submitLabel = $('#submit-label');
        const feedback = $('#absensi-feedback');

        const statusPanel = {
            badge: $('#absensi-overall-badge'),

            radius: $('#absensi-radius-message'),
            radiusDetail: $('#absensi-radius-detail'),

            schedule: $('#absensi-schedule-message'),
            scheduleDetail: $('#absensi-schedule-detail'),

            attendance: $('#absensi-attendance-message'),
            attendanceDetail: $('#absensi-attendance-detail'),

            summary: $('#absensi-server-message'),
            summaryText: $('#absensi-server-message-text'),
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

        const csrf = document.querySelector('meta[name="csrf-token"]')?.content ?? '';

        const photoPreview = $('#absensi-photo-preview');
        const photoStatus = $('#photo-status');
        const cameraFrame = $('#camera-frame');
        const captureButton = $('#btn-capture');
        const retakeButton = $('#btn-retake');

        const state = {
            mode: 'berangkat',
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
            serverState: null,
            capturedImage: null,
            map: null,
            userMarker: null,
            accuracyCircle: null,
            officeMarker: null,
            officeCircle: null,
            hasCenteredOnUser: false,
            initLoading: false,
            initFailed: false,
        };

        const modeDescriptions = {
            berangkat: 'Pastikan Anda berada di area absensi sebelum mengirim Berangkat.',
            pulang: 'Pastikan data absensi masuk Anda tersedia dan sudah memasuki waktu pulang.',
            ijin: 'Pengajuan ijin wajib menyertakan foto dan keterangan.',
            'dinas-luar': 'Pengajuan Dinas Luar wajib menyertakan foto dan keterangan.',
        };

        const submitLabels = {
            berangkat: 'Kirim Absensi Berangkat',
            pulang: 'Kirim Absensi Pulang',
            ijin: 'Kirim Pengajuan Ijin',
            'dinas-luar': 'Kirim Pengajuan Dinas Luar',
        };

        function showAbsensiAlert(response, type = 'warning') {
            if (typeof Swal === 'undefined') {
                console.error('SweetAlert2 belum dimuat.', response);
                alert(response.message || 'Terjadi kendala pada proses absensi.');
                return;
            }

            Swal.fire({
                icon: type,
                title: response.title || 'Informasi Absensi',
                html: `
                    <div class="text-start">
                        <p>${response.message || 'Terjadi kendala pada proses absensi.'}</p>
                        ${response.detail ? `<p>${response.detail}</p>` : ''}
                        ${response.remaining ? `
                            <div class="alert alert-info mb-0">
                                ${response.remaining}
                            </div>
                        ` : ''}
                    </div>
                `,
                confirmButtonText: 'Mengerti',
                buttonsStyling: false,
                customClass: {
                    confirmButton: 'btn btn-primary'
                }
            });
        }

        function showFeedback(message, type = 'info') {
            feedback.hidden = false;
            feedback.className = `absensi-feedback is-${type}`;
            feedback.textContent = message;
        }

        function hideFeedback() {
            feedback.hidden = true;
            feedback.textContent = '';
        }

        /**
         * Mengubah tampilan ringkasan pesan absensi.
         */
        function setAbsensiMessage(message, type = 'info') {
            statusPanel.summary.className = `absensi-message-summary is-${type}`;
            statusPanel.summaryText.textContent = message;
        }

        /**
         * Format jam dari data server.
         */
        function formatAbsensiTime(value) {
            if (!value) return '-';

            const match = String(value).match(/(?:T|\s)(\d{2}:\d{2})/);

            return match ? `${match[1]} WIB` : String(value);
        }

        /**
         * Memperbarui seluruh informasi status absensi.
         */
        function updateAbsensiStatus() {
            const data = state.serverState;

            // --------------------------------------------------
            // FORMAT JARAK
            // --------------------------------------------------

            const formatDistance = (distance) => {
                const value = Number(distance);

                if (!Number.isFinite(value)) {
                    return '-';
                }

                if (value > 1000) {
                    return `${(value / 1000).toFixed(2).replace('.', ',')} km`;
                }

                return `${Math.round(value)} meter`;
            };

            const currentDistance = state.distance !== null
                ? formatDistance(state.distance)
                : null;

            // --------------------------------------------------
            // STATUS GPS DAN RADIUS
            // --------------------------------------------------

            if (!state.gpsReady) {
                statusPanel.radius.textContent = 'GPS belum tersedia';
                statusPanel.radiusDetail.textContent = 'Aktifkan izin lokasi perangkat';
            } else if (state.distance === null) {
                statusPanel.radius.textContent = 'Jarak belum diketahui';
                statusPanel.radiusDetail.textContent =
                    `Akurasi ±${Math.round(state.accuracy || 0)} meter`;
            } else if (state.distance <= 30) {
                statusPanel.radius.textContent = 'Dalam radius absensi';
                statusPanel.radiusDetail.textContent =
                    `${currentDistance} dari rumah sakit · Akurasi ±${Math.round(state.accuracy || 0)} meter`;
            } else {
                statusPanel.radius.textContent = 'Di luar radius absensi';
                statusPanel.radiusDetail.textContent =
                    `${currentDistance} dari rumah sakit · Melebihi batas 30 meter`;
            }

            // --------------------------------------------------
            // STATUS SERVER
            // --------------------------------------------------

            if (state.initLoading) {
                statusPanel.badge.textContent = 'MEMUAT';
                statusPanel.schedule.textContent = 'Memeriksa jadwal...';
                statusPanel.scheduleDetail.textContent = 'Menghubungi server';
                statusPanel.attendance.textContent = 'Memeriksa absensi...';
                statusPanel.attendanceDetail.textContent = 'Mengambil data kehadiran';

                setAbsensiMessage('Sedang memeriksa status absensi Anda...', 'info');
                return;
            }

            if (state.initFailed) {
                statusPanel.badge.textContent = 'GAGAL';
                statusPanel.schedule.textContent = 'Tidak dapat dimuat';
                statusPanel.scheduleDetail.textContent = 'Periksa koneksi internet';
                statusPanel.attendance.textContent = 'Tidak dapat dimuat';
                statusPanel.attendanceDetail.textContent = 'Status belum dapat diverifikasi';

                setAbsensiMessage(
                    'Gagal mengambil status absensi dari server. Tekan Perbarui Lokasi GPS untuk mencoba kembali.',
                    'danger'
                );
                return;
            }

            if (!data) {
                statusPanel.badge.textContent = 'MENUNGGU';
                return;
            }

            // --------------------------------------------------
            // STATUS JADWAL
            // --------------------------------------------------

            const jadwal = data.jadwal;
            const shift = data.shift;

            if (!jadwal) {
                statusPanel.schedule.textContent = 'Jadwal tidak ditemukan';
                statusPanel.scheduleDetail.textContent =
                    'Silakan hubungi Administrator Jadwal';
            } else if (Number(jadwal.progress) === 2) {
                statusPanel.schedule.textContent = 'Menunggu validasi';
                statusPanel.scheduleDetail.textContent =
                    'Jadwal belum divalidasi Kepegawaian';
            } else if (Number(jadwal.progress) === 3) {
                statusPanel.schedule.textContent = shift?.shift || 'Jadwal tersedia';
                statusPanel.scheduleDetail.textContent = shift
                    ? `Masuk ${formatAbsensiTime(shift.berangkat)} · Pulang ${formatAbsensiTime(shift.pulang)}`
                    : ''; // Referensi shift belum ditemukan
            } else {
                statusPanel.schedule.textContent = 'Jadwal belum tersedia';
                statusPanel.scheduleDetail.textContent =
                    'Silakan hubungi Administrator Jadwal';
            }

            // --------------------------------------------------
            // STATUS KEHADIRAN
            // --------------------------------------------------

            const show = data.show;
            const showMalam = data.showMalam;
            const ijin = data.ijin;
            const oncall = data.oncall;

            const hasOpenToday = Boolean(show && !show.tgl_out);
            const hasCompletedToday = Boolean(show && show.tgl_out);
            const hasOpenOvernight = Boolean(showMalam && !showMalam.tgl_out);

            let attendanceDetail = '';

            if (ijin) {
                statusPanel.attendance.textContent = 'Pengajuan izin tercatat';
                attendanceDetail = ijin.keterangan || 'Pengajuan izin sudah tersimpan';
            } else if (oncall) {
                statusPanel.attendance.textContent = 'Absensi on-call tercatat';
                attendanceDetail = oncall.tgl_in
                    ? `Waktu masuk ${formatAbsensiTime(oncall.tgl_in)}`
                    : 'Data on-call sudah ditemukan';
            } else if (hasOpenOvernight) {
                statusPanel.attendance.textContent = 'Sudah masuk · Belum pulang';
                attendanceDetail =
                    `Masuk ${formatAbsensiTime(showMalam.tgl_in)} · Shift malam`;
            } else if (hasOpenToday) {
                statusPanel.attendance.textContent = 'Sudah absen masuk';
                attendanceDetail =
                    `Masuk ${formatAbsensiTime(show.tgl_in)} · Belum absen pulang`;
            } else if (hasCompletedToday) {
                statusPanel.attendance.textContent = 'Absensi hari ini selesai';
                attendanceDetail =
                    `Masuk ${formatAbsensiTime(show.tgl_in)} · Pulang ${formatAbsensiTime(show.tgl_out)}`;
            } else {
                statusPanel.attendance.textContent = 'Belum absen hari ini';
                attendanceDetail = 'Belum ditemukan data absensi masuk hari ini';
            }

            statusPanel.attendanceDetail.textContent = attendanceDetail;

            // --------------------------------------------------
            // PESAN UTAMA BERDASARKAN KONDISI
            // --------------------------------------------------

            statusPanel.badge.textContent = 'TERVERIFIKASI';

            if (!state.gpsReady) {
                statusPanel.badge.textContent = 'GPS';

                setAbsensiMessage(
                    'Aktifkan GPS agar lokasi absensi dapat diverifikasi.',
                    'warning'
                );
                return;
            }

            if (
                (state.mode === 'berangkat' || state.mode === 'pulang') &&
                state.distance !== null &&
                state.distance > 30
            ) {
                statusPanel.badge.textContent = 'DI LUAR RADIUS';

                setAbsensiMessage(
                    `Lokasi Anda berjarak ${currentDistance} dari rumah sakit. Batas maksimal absensi adalah 30 meter.`,
                    'danger'
                );
                return;
            }

            if (Number(jadwal?.progress) === 2) {
                statusPanel.badge.textContent = 'MENUNGGU';

                setAbsensiMessage(
                    'Jadwal Anda belum divalidasi oleh bagian Kepegawaian. Absensi belum dapat dilakukan.',
                    'warning'
                );
                return;
            }

            if (ijin || oncall) {
                statusPanel.badge.textContent = 'SUDAH TERCATAT';

                setAbsensiMessage(
                    ijin
                        ? 'Pengajuan izin Anda sudah tercatat hari ini.'
                        : 'Data absensi on-call Anda sudah tercatat hari ini.',
                    'info'
                );
                return;
            }

            if (hasCompletedToday) {
                statusPanel.badge.textContent = 'SELESAI';

                setAbsensiMessage(
                    'Anda sudah menyelesaikan absensi masuk dan pulang hari ini.',
                    'success'
                );
                return;
            }

            if (state.mode === 'pulang' && !hasOpenToday && !hasOpenOvernight) {
                statusPanel.badge.textContent = 'BELUM MASUK';

                setAbsensiMessage(
                    'Data absensi masuk yang dapat dipulangkan belum ditemukan.',
                    'warning'
                );
                return;
            }

            if (state.mode === 'berangkat' && hasOpenToday) {
                statusPanel.badge.textContent = 'SUDAH MASUK';

                setAbsensiMessage(
                    'Anda sudah melakukan absensi masuk. Silakan gunakan menu Pulang ketika waktunya tiba.',
                    'info'
                );
                return;
            }

            if (!jadwal || !shift) {
                statusPanel.badge.textContent = 'JADWAL';

                setAbsensiMessage(
                    'Jadwal atau referensi shift belum tersedia. Silakan hubungi Administrator Jadwal.',
                    'warning'
                );
                return;
            }

            if (state.mode === 'ijin' || state.mode === 'dinas-luar') {
                statusPanel.badge.textContent = 'SIAP';

                setAbsensiMessage(
                    'GPS aktif. Pengajuan ini tidak menggunakan batas radius 30 meter. Pastikan foto dan keterangan sudah tersedia.',
                    'success'
                );
                return;
            }

            if (state.mode === 'pulang' && (hasOpenToday || hasOpenOvernight)) {
                statusPanel.badge.textContent = 'SIAP PULANG';

                setAbsensiMessage(
                    'Data absensi masuk ditemukan. Pastikan sudah berada dalam radius 30 meter untuk melanjutkan absensi pulang.',
                    'success'
                );
                return;
            }

            statusPanel.badge.textContent = 'SIAP';

            setAbsensiMessage(
                'Status jadwal dan lokasi tersedia. Aktifkan kamera dan ambil foto untuk melanjutkan absensi.',
                'success'
            );
        }

        function updateClock() {
            const now = new Date();

            $('#absensi-clock').textContent = now.toLocaleTimeString('id-ID', {
                hour12: false,
                timeZone: 'Asia/Jakarta',
            }) + ' WIB';
        }

        function calculateDistance(lat1, lng1, lat2, lng2) {
            const earthRadius = 6371000;
            const toRad = (value) => value * Math.PI / 180;

            const dLat = toRad(lat2 - lat1);
            const dLng = toRad(lng2 - lng1);

            const a =
                Math.sin(dLat / 2) ** 2 +
                Math.cos(toRad(lat1)) *
                Math.cos(toRad(lat2)) *
                Math.sin(dLng / 2) ** 2;

            return Math.round(
                earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
            );
        }

        function initializeMap() {
            if (!window.L) {
                showFeedback('Library peta Leaflet gagal dimuat. Periksa koneksi internet.', 'error');
                $('#map-live-status').textContent = 'PETA TIDAK TERSEDIA';
                return;
            }

            const mapElement = $('#absensi-map');

            if (!mapElement || state.map) {
                return;
            }

            const officeLocation = [officeLat, officeLng];

            state.map = L.map(mapElement, {
                zoomControl: true,
                scrollWheelZoom: false,
                doubleClickZoom: false,
                dragging: true,
                tap: true,
            });

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 20,
                attribution: '&copy; OpenStreetMap contributors',
            }).addTo(state.map);

            // Titik lokasi rumah sakit.
            if (
                Number.isFinite(officeLat) &&
                Number.isFinite(officeLng) &&
                officeLat !== 0 &&
                officeLng !== 0
            ) {
                state.officeMarker = L.marker(officeLocation)
                    .addTo(state.map)
                    .bindPopup('<strong>Lokasi Absensi Rumah Sakit</strong>');

                // Radius absensi 30 meter.
                state.officeCircle = L.circle(officeLocation, {
                    radius: 30,
                    color: '#dc2626',
                    weight: 2,
                    fillColor: '#ef4444',
                    fillOpacity: 0.13,
                }).addTo(state.map);

                state.map.setView(officeLocation, 17);
            } else {
                state.map.setView([-7.677851, 110.839685], 17);
            }

            state.map.whenReady(() => {
                state.map.invalidateSize();
            });
        }

        function updateLiveMap(latitude, longitude, accuracy = 0) {
            if (!state.map) {
                return;
            }

            const position = [latitude, longitude];

            if (!state.userMarker) {
                const userIcon = L.divIcon({
                    className: 'absensi-user-marker',
                    html: '<span class="absensi-user-marker-pulse"></span><span class="absensi-user-marker-dot"></span>',
                    iconSize: [26, 26],
                    iconAnchor: [13, 13],
                });

                state.userMarker = L.marker(position, {
                    icon: userIcon,
                    zIndexOffset: 1000,
                })
                    .addTo(state.map)
                    .bindPopup('<strong>Posisi GPS Anda</strong>');
            } else {
                state.userMarker.setLatLng(position);
            }

            // Lingkaran akurasi GPS perangkat.
            if (!state.accuracyCircle) {
                state.accuracyCircle = L.circle(position, {
                    radius: Math.max(accuracy, 5),
                    color: '#2563eb',
                    weight: 1,
                    fillColor: '#3b82f6',
                    fillOpacity: 0.10,
                }).addTo(state.map);
            } else {
                state.accuracyCircle.setLatLng(position);
                state.accuracyCircle.setRadius(Math.max(accuracy, 5));
            }

            // Pusatkan peta pada posisi pengguna ketika pertama kali ditemukan.
            if (!state.hasCenteredOnUser) {
                state.map.setView(position, 18);
                state.hasCenteredOnUser = true;
            }

            $('#map-live-status').innerHTML = '<span></span> GPS LIVE';
        }

        function updateGps(position) {
            state.latitude = position.coords.latitude;
            state.longitude = position.coords.longitude;
            state.accuracy = position.coords.accuracy;
            state.gpsReady = true;

            if (
                Number.isFinite(officeLat) &&
                Number.isFinite(officeLng) &&
                officeLat !== 0 &&
                officeLng !== 0
            ) {
                state.distance = calculateDistance(
                    officeLat,
                    officeLng,
                    state.latitude,
                    state.longitude
                );
            }

            gpsStatus.textContent = 'Lokasi ditemukan';

            gpsDistance.textContent = state.distance !== null
                ? `${state.distance} meter dari lokasi absensi · Akurasi ±${Math.round(state.accuracy)} m`
                : `Akurasi ±${Math.round(state.accuracy)} meter`;

            updateLiveMap(
                state.latitude,
                state.longitude,
                state.accuracy
            );

            updateSubmitState();

            updateAbsensiStatus();

            if (
                !state.initLoaded &&
                !state.initLoading &&
                !state.initFailed
            ) {
                refreshServerState();
            }
        }

        function handleGpsError(error) {
            state.gpsReady = false;

            const messages = {
                1: 'Izin lokasi ditolak. Aktifkan izin lokasi pada browser.',
                2: 'Lokasi belum dapat ditemukan. Periksa GPS perangkat.',
                3: 'Waktu pencarian lokasi habis. Coba perbarui GPS.',
            };

            gpsStatus.textContent = 'GPS belum tersedia';
            gpsDistance.textContent = messages[error.code] ?? 'Terjadi masalah pada GPS.';

            updateSubmitState();

            updateAbsensiStatus();

            $('#map-live-status').textContent = 'GPS TIDAK AKTIF';
        }

        function startGps() {
            if (!window.isSecureContext) {
                gpsStatus.textContent = 'HTTPS diperlukan';
                gpsDistance.textContent = 'Kamera dan GPS memerlukan HTTPS atau localhost.';
                return;
            }

            if (!navigator.geolocation) {
                gpsStatus.textContent = 'Tidak didukung';
                gpsDistance.textContent = 'Browser tidak mendukung geolocation.';
                return;
            }

            gpsStatus.textContent = 'Mencari lokasi...';

            if (state.watchId !== null) {
                navigator.geolocation.clearWatch(state.watchId);
            }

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

        async function refreshServerState() {
            if (!state.gpsReady || state.initLoading) {
                return;
            }

            state.initLoading = true;
            updateSubmitState();

            updateAbsensiStatus();

            try {
                const response = await fetch(endpoints.init, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'X-CSRF-TOKEN': csrf,
                    },
                    body: JSON.stringify({
                        user: root.dataset.userId,
                        lokasi: `${state.latitude},${state.longitude}`,
                        latitude: state.latitude,
                        longitude: state.longitude,
                    }),
                });

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.message || 'Gagal memuat status absensi.'
                    );
                }

                // Endpoint init tidak mengirim properti code.
                // Simpan langsung seluruh respons server.
                state.serverState = result;
                state.initLoaded = true;
                state.initFailed = false;

                updateSubmitState();

            } catch (error) {
                state.initFailed = true;

                showFeedback(
                    error.message || 'Gagal memuat status absensi.',
                    'error'
                );

            } finally {
                state.initLoading = false;
                updateSubmitState();
                updateAbsensiStatus();
            }
        }
                /**
         * Menunggu sampai elemen video benar-benar menerima frame.
         * Penting untuk kompatibilitas Safari dan iOS PWA.
         */
        function waitForVideoReady(timeout = 5000) {
            return new Promise((resolve, reject) => {
                let completed = false;
                let timeoutId;

                const cleanup = () => {
                    clearTimeout(timeoutId);

                    video.removeEventListener('loadeddata', checkReady);
                    video.removeEventListener('canplay', checkReady);
                    video.removeEventListener('playing', checkReady);
                };

                const finish = (callback, value) => {
                    if (completed) return;

                    completed = true;
                    cleanup();
                    callback(value);
                };

                const checkReady = () => {
                    if (
                        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
                        video.videoWidth > 0 &&
                        video.videoHeight > 0
                    ) {
                        finish(resolve, true);
                    }
                };

                video.addEventListener('loadeddata', checkReady);
                video.addEventListener('canplay', checkReady);
                video.addEventListener('playing', checkReady);

                timeoutId = window.setTimeout(() => {
                    finish(
                        reject,
                        new Error('Video kamera tidak menghasilkan frame.')
                    );
                }, timeout);

                checkReady();
            });
        }

        /**
         * Memasang stream kamera dengan mekanisme recovery
         * untuk iOS Safari dan Home Screen PWA.
         */
        async function attachCameraStream(stream) {
            const attach = async () => {
                video.pause();
                video.srcObject = null;

                // Berikan waktu WebKit melepaskan koneksi video sebelumnya.
                await new Promise(resolve => {
                    requestAnimationFrame(() => resolve());
                });

                video.srcObject = stream;

                const playPromise = video.play();

                if (playPromise && typeof playPromise.then === 'function') {
                    await playPromise;
                }

                await waitForVideoReady(4000);
            };

            try {
                await attach();

            } catch (firstError) {
                console.warn(
                    'Video belum menghasilkan frame. Mencoba recovery:',
                    firstError
                );

                // Pastikan stream kamera masih aktif.
                if (!stream.active) {
                    throw new Error('Stream kamera sudah tidak aktif.');
                }

                // Lepaskan elemen video dari stream.
                video.pause();
                video.srcObject = null;

                // Beri jeda untuk WebKit.
                await new Promise(resolve => {
                    window.setTimeout(resolve, 300);
                });

                // Pasang kembali stream yang sama.
                await attach();
            }

            // Pastikan video benar-benar siap.
            if (
                video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
                video.videoWidth === 0 ||
                video.videoHeight === 0
            ) {
                throw new Error('Kamera aktif tetapi gambar belum dapat ditampilkan.');
            }

            console.info('Camera video ready:', {
                width: video.videoWidth,
                height: video.videoHeight,
                readyState: video.readyState,
                streamActive: stream.active
            });
        }

        async function startCamera() {
            if (!window.isSecureContext) {
                showFeedback('Kamera memerlukan HTTPS atau localhost.', 'error');
                return;
            }

            if (!navigator.mediaDevices?.getUserMedia) {
                showFeedback('Browser tidak mendukung akses kamera.', 'error');
                return;
            }

            if (state.capturedImage) {
                retakePhoto();
            }

            stopCamera();

            cameraStatus.textContent = 'Mengaktifkan...';
            cameraDescription.textContent = 'Meminta izin kamera perangkat';

            try {
                video.setAttribute('autoplay', '');
                video.setAttribute('muted', '');
                video.setAttribute('playsinline', '');

                video.muted = true;
                video.playsInline = true;
                video.autoplay = true;

                state.stream = await navigator.mediaDevices.getUserMedia({
                    audio: false,
                    video: {
                        facingMode: { ideal: state.cameraFacing },
                        width: { ideal: 1280 },
                        height: { ideal: 720 },
                    },
                });

                // Pasang stream dengan recovery khusus iOS PWA.
                await attachCameraStream(state.stream);

                // Kamera sudah menghasilkan frame.
                // Sekarang baru terapkan efek mirrored.
                applyMirror();

                state.cameraReady = true;
                placeholder.hidden = true;

                cameraStatus.textContent = 'Aktif';
                cameraDescription.textContent = state.cameraFacing === 'user'
                    ? 'Kamera depan'
                    : 'Kamera belakang';

                $('#btn-camera-switch').disabled = false;
                $('#btn-camera-mirror').disabled = false;

                updateSubmitState();
            } catch (error) {
                state.cameraReady = false;

                if (state.stream) {
                    state.stream.getTracks().forEach(track => track.stop());
                    state.stream = null;
                }

                video.srcObject = null;

                cameraStatus.textContent = 'Tidak aktif';

                console.error('Detail kegagalan kamera:', {
                    name: error.name,
                    message: error.message,
                    error: error
                });

                const cameraErrors = {
                    NotAllowedError: {
                        description: 'Izin kamera tidak tersedia.',
                        message: 'Periksa izin kamera pada pengaturan browser atau aplikasi PWA.'
                    },
                    NotFoundError: {
                        description: 'Kamera tidak ditemukan.',
                        message: 'Perangkat tidak memiliki kamera yang dapat digunakan.'
                    },
                    NotReadableError: {
                        description: 'Kamera sedang tidak dapat digunakan.',
                        message: 'Kamera mungkin sedang digunakan aplikasi lain. Tutup aplikasi yang menggunakan kamera lalu coba kembali.'
                    },
                    OverconstrainedError: {
                        description: 'Konfigurasi kamera tidak didukung.',
                        message: 'Perangkat tidak mendukung konfigurasi kamera yang diminta.'
                    },
                    AbortError: {
                        description: 'Kamera gagal dimulai.',
                        message: 'Terjadi gangguan saat mengaktifkan kamera. Silakan coba kembali.'
                    }
                };

                const detail = cameraErrors[error.name] || {
                    description: 'Kamera gagal diaktifkan.',
                    message: error.message || 'Tidak dapat mengaktifkan kamera.'
                };

                cameraDescription.textContent = detail.description;
                showFeedback(detail.message, 'error');

                updateSubmitState();
            }
        }

        function stopCamera() {
            if (state.stream) {
                state.stream.getTracks().forEach((track) => track.stop());
            }

            state.stream = null;
            video.srcObject = null;
            state.cameraReady = false;

            placeholder.hidden = false;

            $('#btn-camera-switch').disabled = true;
            $('#btn-camera-mirror').disabled = true;

            updateSubmitState();
        }

        function applyMirror() {
            const shouldMirror = state.cameraFacing === 'user' && state.mirror;

            video.style.transform = shouldMirror ? 'scaleX(-1)' : 'none';
        }

        async function switchCamera() {
            state.cameraFacing = state.cameraFacing === 'user'
                ? 'environment'
                : 'user';

            await startCamera();
        }

        function capturePhoto() {
            if (!state.cameraReady || !video.videoWidth || !video.videoHeight) {
                throw new Error('Kamera belum siap. Aktifkan kamera terlebih dahulu.');
            }

            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;

            const context = canvas.getContext('2d');

            if (state.cameraFacing === 'user' && state.mirror) {
                context.translate(canvas.width, 0);
                context.scale(-1, 1);
            }

            context.drawImage(video, 0, 0, canvas.width, canvas.height);

            return canvas.toDataURL('image/jpeg', 0.90);
        }

        function takePhoto() {
            if (!state.cameraReady) {
                showFeedback('Aktifkan kamera terlebih dahulu.', 'warning');
                return;
            }

            try {
                state.capturedImage = capturePhoto();

                photoPreview.src = state.capturedImage;
                photoPreview.hidden = false;

                cameraFrame.classList.add('is-captured');

                captureButton.hidden = true;
                retakeButton.hidden = false;

                photoStatus.textContent = 'Foto berhasil diambil. Periksa hasil foto sebelum mengirim absensi.';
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

            photoStatus.textContent = 'Silakan ambil foto kembali.';
            photoStatus.classList.remove('is-ready');

            updateSubmitState();
        }

        function updateMode(mode) {
            state.mode = mode;

            root.querySelectorAll('[data-mode]').forEach((button) => {
                button.classList.toggle('active', button.dataset.mode === mode);
            });

            const needsDescription = mode === 'ijin' || mode === 'dinas-luar';

            $('#keterangan-wrap').hidden = !needsDescription;
            $('#selected-info').querySelector('span').textContent = modeDescriptions[mode];
            submitLabel.textContent = submitLabels[mode];

            hideFeedback();
            updateSubmitState();
            updateAbsensiStatus();
        }

        function isModeAllowed(mode) {
            const data = state.serverState;

            if (!data) {
                return false;
            }

            const jadwal = data.jadwal;
            const shift = data.shift;

            const show = data.show;
            const showMalam = data.showMalam;
            const ijin = data.ijin;
            const dinasLuar = data.oncall;

            const hasOpenToday = Boolean(show && !show.tgl_out);
            const hasCompletedToday = Boolean(show && show.tgl_out);
            const hasOpenOvernight = Boolean(showMalam && !showMalam.tgl_out);

            // Jadwal belum divalidasi Kepegawaian.
            if (jadwal && Number(jadwal.progress) === 2) {
                return false;
            }

            // Sudah menyelesaikan absensi hari ini.
            if (hasCompletedToday) {
                return false;
            }

            // Sudah mengajukan Ijin atau Dinas Luar.
            if (ijin || dinasLuar) {
                return false;
            }

            const hasWorkingShift = Boolean(
                shift &&
                !(shift.berangkat === '00:00:00' &&
                shift.pulang === '00:00:00')
            );

            // Pulang: wajib memiliki absensi masuk yang belum selesai.
            if (mode === 'pulang') {
                return (
                    state.distance !== null &&
                    state.distance <= 30 &&
                    (hasOpenToday || hasOpenOvernight)
                );
            }

            // Berangkat: wajib berada dalam radius 30 meter.
            if (mode === 'berangkat') {
                return (
                    state.distance !== null &&
                    state.distance <= 30 &&
                    !hasOpenToday &&
                    hasWorkingShift
                );
            }

            // Ijin dan Dinas Luar:
            // Tidak menggunakan validasi radius rumah sakit.
            if (mode === 'ijin' || mode === 'dinas-luar') {
                return (
                    !hasOpenToday &&
                    (hasWorkingShift || hasOpenOvernight)
                );
            }

            return false;
        }

        function updateSubmitState() {
            const deviceReady =
                state.cameraReady &&
                state.gpsReady &&
                Boolean(state.capturedImage);

            const modeReady = isModeAllowed(state.mode);

            submitButton.disabled =
                !deviceReady ||
                !modeReady ||
                state.submitting;

            captureButton.disabled =
                !state.cameraReady ||
                state.submitting ||
                Boolean(state.capturedImage);

            retakeButton.disabled = state.submitting;

            if (state.submitting) {
                submitLabel.textContent = 'Mengirim Absensi...';
                return;
            }

            if (!state.gpsReady) {
                submitLabel.textContent = 'Menunggu Lokasi GPS';
                return;
            }

            if (!state.cameraReady) {
                submitLabel.textContent = 'Aktifkan Kamera Terlebih Dahulu';
                return;
            }

            if (!state.capturedImage) {
                submitLabel.textContent = 'Jepret Foto Terlebih Dahulu';
                return;
            }

            if (state.initLoading) {
                submitLabel.textContent = 'Memuat Status Absensi...';
                return;
            }

            if (state.initFailed) {
                submitLabel.textContent = 'Gagal Memuat Status - Perbarui';
                return;
            }

            if (!state.serverState) {
                submitLabel.textContent = 'Status Absensi Belum Dimuat';
                return;
            }

            if (!modeReady) {
                submitLabel.textContent = 'Absensi Belum Tersedia';
                return;
            }

            submitLabel.textContent = submitLabels[state.mode];
        }

        async function requestValidation() {
            let url;

            if (state.mode === 'berangkat') {
                url = endpoints.validateBerangkat;
            } else if (state.mode === 'pulang') {
                url = endpoints.validatePulang;
            } else {
                url = endpoints.validateIjin;
            }

            const response = await fetch(url, {
                headers: {
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
            });

            const result = await response.json();

            if (!response.ok || result.code !== 200) {
                setAbsensiMessage(
                    result.message || 'Validasi absensi tidak berhasil.',
                    'warning'
                );

                showAbsensiAlert(result, 'warning');
                return false;
            }

            return result;
        }

        async function submitAttendance() {
            if (!isModeAllowed(state.mode)) {
                showFeedback(
                    'Jenis absensi ini belum dapat dilakukan berdasarkan status jadwal atau absensi Anda hari ini.',
                    'warning'
                );
                return;
            }

            if (state.submitting) {
                return;
            }

            if (!state.gpsReady || !state.cameraReady) {
                showFeedback('Pastikan GPS dan kamera sudah aktif.', 'warning');
                return;
            }

            const needsDescription = state.mode === 'ijin' || state.mode === 'dinas-luar';
            const description = $('#absensi-keterangan').value.trim();

            if (needsDescription && description.length < 3) {
                showFeedback('Keterangan wajib diisi minimal 3 karakter.', 'warning');
                $('#absensi-keterangan').focus();
                return;
            }

            if (
                (state.mode === 'berangkat' || state.mode === 'pulang') &&
                state.distance !== null &&
                state.distance > 30
            ) {
                showFeedback(
                    `Anda berada ${state.distance} meter dari lokasi absensi. Batas maksimal 30 meter.`,
                    'error'
                );
                return;
            }

            state.submitting = true;
            submitButton.disabled = true;
            submitLabel.textContent = 'Memvalidasi...';

            try {
                const validationResult = await requestValidation();

                if (!validationResult) {
                    return;
                }

                if (!state.capturedImage) {
                    throw new Error('Silakan jepret foto terlebih dahulu.');
                }

                const image = state.capturedImage;

                const urls = {
                    berangkat: endpoints.berangkat,
                    pulang: endpoints.pulang,
                    ijin: endpoints.ijin,
                    'dinas-luar': endpoints.dinasLuar,
                };

                submitLabel.textContent = 'Mengirim Absensi...';

                const response = await fetch(urls[state.mode], {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'X-CSRF-TOKEN': csrf,
                    },
                    body: JSON.stringify({
                        image,
                        latitude: state.latitude,
                        longitude: state.longitude,
                        keterangan: description,
                        is_fake_gps: 0,
                    }),
                });

                const result = await response.json();

                if (!response.ok || result.code !== 200) {
                    setAbsensiMessage(
                        result.message || 'Absensi gagal diproses.',
                        'danger'
                    );

                    showAbsensiAlert(result, 'warning');
                    return;
                }

                if (!response.ok || result.code !== 200) {
                    throw new Error(result.message ?? 'Absensi gagal disimpan.');
                }

                showFeedback(result.message ?? 'Absensi berhasil disimpan.', 'success');

                $('#absensi-keterangan').value = '';
                $('#keterangan-counter').textContent = '0 / 1000 karakter';

                await refreshServerState();

                setAbsensiMessage(
                    result.message || 'Absensi berhasil disimpan.',
                    'success'
                );
            } catch (error) {
                showFeedback(error.message || 'Terjadi kesalahan saat mengirim absensi.', 'error');
                setAbsensiMessage(
                    error.message || 'Terjadi kesalahan saat mengirim absensi.',
                    'danger'
                );
            } finally {
                state.submitting = false;
                updateSubmitState();
            }
        }
                // Event listener untuk pilihan jenis absensi.
        root.querySelectorAll('[data-mode]').forEach((button) => {
            button.addEventListener('click', () => {
                updateMode(button.dataset.mode);
            }, { signal: lifecycleSignal });
        });

        // Tombol kamera.
        $('#btn-camera-start').addEventListener('click', startCamera, {
            signal: lifecycleSignal
        });

        $('#btn-camera-switch').addEventListener('click', switchCamera, {
            signal: lifecycleSignal
        });

        $('#btn-camera-mirror').addEventListener('click', () => {
            state.mirror = !state.mirror;
            applyMirror();
        }, { signal: lifecycleSignal });

        // Tombol submit absensi.
        $('#btn-submit').addEventListener('click', submitAttendance, {
            signal: lifecycleSignal
        });

        // Tombol perbarui GPS dan status server.
        $('#btn-refresh').addEventListener('click', () => {
            state.initFailed = false;
            state.initLoaded = false;

            if (state.gpsReady) {
                refreshServerState();
            } else {
                startGps();
            }
        }, { signal: lifecycleSignal });

        // Penghitung karakter keterangan.
        $('#absensi-keterangan').addEventListener('input', (event) => {
            $('#keterangan-counter').textContent =
                `${event.target.value.length} / 1000 karakter`;
        }, { signal: lifecycleSignal });

        // Jalankan jam.
        updateClock();
        const clockInterval = window.setInterval(updateClock, 1000);

        // Inisialisasi mode awal.
        updateMode('berangkat');

        // Mulai GPS dan pemeriksaan status absensi.
        startGps();
        updateAbsensiStatus();

        // Tidak otomatis menyalakan kamera sebelum pengguna memberi izin.
        captureButton.addEventListener('click', takePhoto, {
            signal: lifecycleSignal
        });

        retakeButton.addEventListener('click', retakePhoto, {
            signal: lifecycleSignal
        });

        // Inisialisasi peta.
        initializeMap();

        /**
         * Recovery preview kamera ketika aplikasi kembali terlihat.
         * Penting untuk Safari dan iOS Home Screen PWA.
         */
        const handleVisibilityChange = async () => {
            if (
                document.visibilityState !== 'visible' ||
                !state.cameraReady ||
                !state.stream
            ) {
                return;
            }

            const track = state.stream.getVideoTracks()[0];

            if (!track || track.readyState !== 'live') {
                return;
            }

            // Periksa apakah preview masih menghasilkan frame.
            if (
                video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
                video.videoWidth === 0 ||
                video.videoHeight === 0
            ) {
                try {
                    await attachCameraStream(state.stream);
                    applyMirror();

                    console.info('Preview kamera berhasil dipulihkan.');
                } catch (error) {
                    console.error('Recovery preview kamera gagal:', error);

                    cameraStatus.textContent = 'Preview terganggu';
                    cameraDescription.textContent =
                        'Aktifkan ulang kamera untuk melanjutkan.';

                    updateSubmitState();
                }
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange, {
            signal: lifecycleSignal
        });

        // Fallback untuk perpindahan halaman browser biasa / PWA.
        const handlePageHide = () => {
            if (activeAbsensiCleanup) {
                activeAbsensiCleanup();
                activeAbsensiCleanup = null;
            }
        };

        window.addEventListener('pagehide', handlePageHide, { once: true });

        /**
         * Cleanup dipanggil setiap kali meninggalkan halaman Absensi,
         * termasuk navigasi wire:navigate dan pagehide browser.
         */
        activeAbsensiCleanup = () => {
            // Hapus seluruh event listener yang terikat lifecycle ini.
            lifecycleController.abort();

            // Hapus listener pagehide milik instance ini.
            window.removeEventListener('pagehide', handlePageHide);

            // Hentikan interval jam.
            window.clearInterval(clockInterval);

            // Hentikan GPS watcher.
            if (state.watchId !== null && navigator.geolocation) {
                navigator.geolocation.clearWatch(state.watchId);
                state.watchId = null;
            }

            // Hentikan seluruh track kamera.
            if (state.stream) {
                state.stream.getTracks().forEach((track) => track.stop());
                state.stream = null;
            }

            // Lepaskan stream dari elemen video.
            video.pause();
            video.srcObject = null;
            state.cameraReady = false;

            // Hapus instance Leaflet.
            if (state.map) {
                state.map.remove();
                state.map = null;
            }

            // Penting untuk DOM snapshot/cache Livewire:
            // saat halaman dibuka lagi, ia harus diinisialisasi ulang.
            if (root.dataset.initialized === '1') {
                root.dataset.initialized = '0';
            }
        };
    }

    // --------------------------------------------------
    // INITIAL LOAD
    // --------------------------------------------------

    // Halaman pertama kali dibuka.
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeAbsensi, {
            once: true
        });
    } else {
        initializeAbsensi();
    }

    // --------------------------------------------------
    // LIVEWIRE NAVIGATION LIFECYCLE
    // --------------------------------------------------

    // Bersihkan instance SEBELUM Livewire mengganti / menyimpan DOM halaman.
    document.addEventListener('livewire:navigating', () => {
        if (activeAbsensiCleanup) {
            activeAbsensiCleanup();
            activeAbsensiCleanup = null;
        }
    });

    // Jalankan ulang setiap kali navigasi Livewire selesai.
    document.addEventListener('livewire:navigated', initializeAbsensi);

})();
