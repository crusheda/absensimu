
(function () {
    'use strict';

    if (window.EAbsensiPWAInitialized) return;
    window.EAbsensiPWAInitialized = true;

    let deferredPrompt = null;
    let isInstalling = false;

    const isStandalone = () => {
        return window.matchMedia('(display-mode: standalone)').matches ||
            window.navigator.standalone === true;
    };

    function updateUI() {
        const button = document.getElementById('pwaInstallButton');
        const status = document.getElementById('pwaInstallStatus');
        const help = document.getElementById('pwaInstallHelp');
        const helpText = document.getElementById('pwaInstallHelpText');
        const appStatus = document.getElementById('pwaAppStatus');
        const networkStatus = document.getElementById('pwaNetworkStatus');

        const installed = isStandalone();

        if (status) {
            status.textContent = installed
                ? 'Aplikasi sudah terpasang.'
                : 'Pasang E-Absensi di perangkat Anda.';
        }

        if (appStatus) {
            appStatus.textContent = installed
                ? 'Terpasang'
                : 'Belum terpasang';
        }

        if (networkStatus) {
            networkStatus.textContent = navigator.onLine
                ? 'Terhubung'
                : 'Offline';
        }

        if (button) {
            button.hidden = installed || !deferredPrompt || isInstalling;
        }

        if (help) {
            help.hidden = installed || !!deferredPrompt;

            if (helpText && !installed && !deferredPrompt) {
                helpText.textContent =
                    /iphone|ipad|ipod/i.test(navigator.userAgent)
                        ? 'Buka Safari, tekan Bagikan, lalu pilih Tambahkan ke Layar Utama.'
                        : 'Gunakan menu browser dan pilih Instal Aplikasi atau Tambahkan ke Layar Utama.';
            }
        }
    }

    async function install() {
        if (!deferredPrompt || isInstalling) return;

        isInstalling = true;
        updateUI();

        const promptEvent = deferredPrompt;

        try {
            // prompt hanya dipanggil setelah pengguna menekan tombol.
            await promptEvent.prompt();

            const result = await promptEvent.userChoice;

            if (result.outcome === 'accepted') {
                console.log('Instalasi E-Absensi diterima.');
            } else {
                console.log('Instalasi E-Absensi dibatalkan.');
            }

        } catch (error) {
            console.error('Instalasi PWA gagal:', error);
        } finally {
            deferredPrompt = null;
            isInstalling = false;
            updateUI();
        }
    }

    // Browser menawarkan kemampuan instalasi.
    window.addEventListener('beforeinstallprompt', event => {
        event.preventDefault();

        deferredPrompt = event;

        updateUI();

        console.log('E-Absensi siap diinstal.');
    });

    // Instalasi berhasil.
    window.addEventListener('appinstalled', () => {
        deferredPrompt = null;
        isInstalling = false;
        updateUI();

        console.log('E-Absensi berhasil diinstal.');
    });

    // Tombol instalasi pada halaman Setting.
    document.addEventListener('click', event => {
        const button = event.target.closest('#pwaInstallButton');

        if (button) {
            install();
        }
    });

    window.addEventListener('online', updateUI);
    window.addEventListener('offline', updateUI);

    document.addEventListener('livewire:navigated', updateUI);

    // Registrasi Service Worker.
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('/service-worker.js', {
                scope: '/'
            }).then(registration => {
                console.log('Service Worker aktif:', registration.scope);
            }).catch(error => {
                console.error('Service Worker gagal:', error);
            });
        });
    }

    window.EAbsensiPWA = {
        install,
        updateUI,
        isStandalone
    };

    updateUI();

})();
