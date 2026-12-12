(function () {
    'use strict';

    if (window.EAbsensiSplashInitialized) return;

    window.EAbsensiSplashInitialized = true;

    const html = document.documentElement;
    const SPLASH_CLASS = 'eabsensi-initial-load';

    let finished = false;

    /**
     * Selesaikan splash.
     */
    function finishSplash() {
        if (finished) return;

        finished = true;

        // Matikan status splash pada dokumen ini.
        html.classList.remove(SPLASH_CLASS);

        const splash = document.getElementById('appSplash');

        if (!splash) return;

        splash.classList.add('hide');

        window.setTimeout(function () {
            splash.remove();
        }, 500);
    }

    /**
     * Navigasi Livewire:
     * Matikan splash SEBELUM DOM halaman diganti.
     */
    document.addEventListener('livewire:navigating', function () {
        finishSplash();
    });

    /**
     * Jika bukan pemuatan dokumen pertama,
     * langsung pastikan splash tidak aktif.
     */
    if (!html.classList.contains(SPLASH_CLASS)) {
        finishSplash();
        return;
    }

    /**
     * Splash hanya tampil saat browser reload / membuka aplikasi.
     */
    function startSplash() {
        if (finished) return;

        window.setTimeout(finishSplash, 1300);
    }

    if (document.readyState === 'complete') {
        startSplash();
    } else {
        window.addEventListener('load', startSplash, {
            once: true
        });
    }

})();
