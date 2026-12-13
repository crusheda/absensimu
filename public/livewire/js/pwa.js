
(function () {
    'use strict';

    if (window.EAbsensiPWAInitialized) return;
    window.EAbsensiPWAInitialized = true;

    let deferredPrompt = null;
    let isInstalling = false;
    let installationCompleted = false;

    const INSTALL_BUTTON_ID = 'pwaInstallButton';
    const INSTALL_STATUS_ID = 'pwaInstallStatus';
    const INSTALL_HELP_ID = 'pwaInstallHelp';
    const INSTALL_HELP_TEXT_ID = 'pwaInstallHelpText';
    const APP_STATUS_ID = 'pwaAppStatus';
    const NETWORK_STATUS_ID = 'pwaNetworkStatus';

    const isStandalone = () => {
        return window.matchMedia('(display-mode: standalone)').matches ||
            window.navigator.standalone === true;
    };

    function isInstalled() {
        return isStandalone() || installationCompleted;
    }

    function getInstallHelpText() {
        const userAgent = navigator.userAgent || '';

        if (/iphone|ipad|ipod/i.test(userAgent)) {
            return 'Buka Safari, tekan tombol Bagikan, lalu pilih Tambahkan ke Layar Utama.';
        }

        if (/android/i.test(userAgent)) {
            return 'Buka menu browser (⋮), lalu pilih Instal Aplikasi atau Tambahkan ke Layar Utama.';
        }

        return 'Gunakan menu browser dan pilih Instal Aplikasi atau Tambahkan ke Layar Utama.';
    }

    function updateUI() {
        const button = document.getElementById(INSTALL_BUTTON_ID);
        const status = document.getElementById(INSTALL_STATUS_ID);
        const help = document.getElementById(INSTALL_HELP_ID);
        const helpText = document.getElementById(INSTALL_HELP_TEXT_ID);
        const appStatus = document.getElementById(APP_STATUS_ID);
        const networkStatus = document.getElementById(NETWORK_STATUS_ID);

        const installed = isInstalled();
        const canInstall = !!deferredPrompt && !isInstalling;

        // Status instalasi.
        if (status) {
            if (installed) {
                status.textContent = 'Aplikasi sudah terpasang.';
            } else if (canInstall) {
                status.textContent = 'E-Absensi siap dipasang di perangkat Anda.';
            } else if (isInstalling) {
                status.textContent = 'Sedang memproses instalasi...';
            } else {
                status.textContent = 'Pasang E-Absensi di perangkat Anda.';
            }
        }

        // Status PWA.
        if (appStatus) {
            appStatus.textContent = installed
                ? 'Terpasang'
                : 'Belum terpasang';
        }

        // Status koneksi.
        if (networkStatus) {
            networkStatus.textContent = navigator.onLine
                ? 'Terhubung'
                : 'Offline';
        }

        // Tombol instalasi.
        if (button) {
            button.hidden = installed || !canInstall;
        }

        // Petunjuk instalasi manual.
        if (help) {
            help.hidden = installed || canInstall || isInstalling;
        }

        if (helpText) {
            helpText.textContent = getInstallHelpText();
        }
    }

    // Menjadwalkan pembaruan setelah DOM selesai diperbarui Livewire.
    function scheduleUpdateUI() {
        window.requestAnimationFrame(() => {
            updateUI();

            // Sinkronisasi kedua untuk mengantisipasi perubahan DOM
            // yang terjadi setelah navigasi Livewire.
            window.requestAnimationFrame(updateUI);
        });
    }

    async function install() {
        if (!deferredPrompt || isInstalling) return;

        isInstalling = true;

        const promptEvent = deferredPrompt;

        updateUI();

        try {
            // Prompt hanya dipanggil setelah interaksi pengguna.
            await promptEvent.prompt();

            const result = await promptEvent.userChoice;

            if (result.outcome === 'accepted') {
                installationCompleted = true;
                console.log('Instalasi E-Absensi diterima.');
            } else {
                console.log('Instalasi E-Absensi dibatalkan.');
            }

        } catch (error) {
            console.error('Instalasi PWA gagal:', error);

        } finally {
            deferredPrompt = null;
            isInstalling = false;

            scheduleUpdateUI();
        }
    }

    // Browser menawarkan kemampuan instalasi.
    window.addEventListener('beforeinstallprompt', event => {
        event.preventDefault();

        deferredPrompt = event;

        scheduleUpdateUI();

        console.log('E-Absensi siap diinstal.');
    });

    // Instalasi berhasil.
    window.addEventListener('appinstalled', () => {
        deferredPrompt = null;
        isInstalling = false;
        installationCompleted = true;

        scheduleUpdateUI();

        console.log('E-Absensi berhasil diinstal.');
    });

    // Delegasi klik tombol instalasi.
    document.addEventListener('click', event => {
        const target = event.target;

        if (!(target instanceof Element)) return;

        const button = target.closest('#' + INSTALL_BUTTON_ID);

        if (!button) return;

        event.preventDefault();
        install();
    });

    // Perubahan koneksi.
    window.addEventListener('online', scheduleUpdateUI);
    window.addEventListener('offline', scheduleUpdateUI);

    // Perubahan status aplikasi dari browser.
    window.matchMedia('(display-mode: standalone)')
        .addEventListener?.('change', scheduleUpdateUI);

    // Navigasi Livewire.
    document.addEventListener('livewire:navigated', scheduleUpdateUI);

    // Halaman pertama kali dibuka.
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', scheduleUpdateUI, {
            once: true
        });
    } else {
        scheduleUpdateUI();
    }

    // Ketika halaman kembali aktif dari cache browser.
    window.addEventListener('pageshow', scheduleUpdateUI);

    // Registrasi Service Worker.
    function registerServiceWorker() {
        const isSecureContext =
            location.protocol === 'https:' ||
            location.hostname === 'localhost' ||
            location.hostname === '127.0.0.1';

        if (!('serviceWorker' in navigator) || !isSecureContext) {
            return;
        }

        navigator.serviceWorker.register('/service-worker.js', {
            scope: '/'
        }).then(registration => {
            console.log('Service Worker aktif:', registration.scope);
        }).catch(error => {
            console.error('Service Worker gagal:', error);
        });
    }

    if (document.readyState === 'complete') {
        registerServiceWorker();
    } else {
        window.addEventListener('load', registerServiceWorker, {
            once: true
        });
    }

    // API global untuk digunakan komponen lain.
    window.EAbsensiPWA = {
        install,
        updateUI,
        scheduleUpdateUI,
        isStandalone,
        isInstalled
    };

    // Sinkronisasi awal.
    scheduleUpdateUI();

})();
