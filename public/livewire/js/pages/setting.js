
(function () {
    'use strict';

    if (window.EAbsensiSettingInitialized) return;
    window.EAbsensiSettingInitialized = true;

    const THEME_KEY = 'eabsensi-theme';

    function updateThemeButtons() {
        const currentTheme =
            document.documentElement.getAttribute('data-theme') || 'light';

        document.querySelectorAll('[data-theme-option]').forEach(button => {
            const active = button.dataset.themeOption === currentTheme;

            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
    }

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

    function initSettingPage() {
        updateThemeButtons();
    }

    // Klik pilihan tema.
    document.addEventListener('click', function (event) {
        const target = event.target;

        if (!(target instanceof Element)) return;

        const button = target.closest('[data-theme-option]');

        if (!button) return;

        applyTheme(button.dataset.themeOption);
    });

    // Navigasi Livewire.
    document.addEventListener('livewire:navigated', initSettingPage);

    // Terapkan preferensi tema sebelum memperbarui tombol.
    try {
        const savedTheme = localStorage.getItem(THEME_KEY);

        if (savedTheme === 'light' || savedTheme === 'dark') {
            document.documentElement.setAttribute('data-theme', savedTheme);
        }
    } catch (error) {
        console.warn('Preferensi tema tidak dapat dibaca.', error);
    }

    // Inisialisasi awal.
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initSettingPage, {
            once: true
        });
    } else {
        initSettingPage();
    }

})();
