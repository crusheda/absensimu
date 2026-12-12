
(function () {
    'use strict';

    if (window.EAbsensiSettingInitialized) return;
    window.EAbsensiSettingInitialized = true;

    const THEME_KEY = 'eabsensi-theme';

    function applyTheme(theme) {
        const selectedTheme = theme === 'dark' ? 'dark' : 'light';

        document.documentElement.setAttribute('data-theme', selectedTheme);

        try {
            localStorage.setItem(THEME_KEY, selectedTheme);
        } catch (error) {
            console.warn('Preferensi tema tidak dapat disimpan.', error);
        }

        updateThemeButtons();
    }

    function updateThemeButtons() {
        const currentTheme =
            document.documentElement.getAttribute('data-theme') || 'light';

        document.querySelectorAll('[data-theme-option]').forEach(button => {
            const active = button.dataset.themeOption === currentTheme;

            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
    }

    function initSettingPage() {
        updateThemeButtons();

        const networkStatus = document.getElementById('pwaNetworkStatus');

        if (networkStatus) {
            networkStatus.textContent = navigator.onLine
                ? 'Terhubung'
                : 'Offline';
        }

        if (window.EAbsensiPWA) {
            window.EAbsensiPWA.updateUI();
        }
    }

    document.addEventListener('click', function (event) {
        const button = event.target.closest('[data-theme-option]');

        if (!button) return;

        applyTheme(button.dataset.themeOption);
    });

    document.addEventListener('livewire:navigated', initSettingPage);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initSettingPage, {
            once: true
        });
    } else {
        initSettingPage();
    }

    window.addEventListener('online', initSettingPage);
    window.addEventListener('offline', initSettingPage);

    // Terapkan preferensi tema sejak halaman pertama dibuka.
    try {
        const savedTheme = localStorage.getItem(THEME_KEY);

        if (savedTheme) {
            document.documentElement.setAttribute('data-theme', savedTheme);
        }
    } catch (error) {
        console.warn('Preferensi tema tidak dapat dibaca.', error);
    }

})();
