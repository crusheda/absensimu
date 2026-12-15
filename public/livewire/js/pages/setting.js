
(function () {
    'use strict';

    if (window.EAbsensiSettingInitialized) return;
    window.EAbsensiSettingInitialized = true;

    const THEME_KEY = 'eabsensi-theme';

    /* =====================================================
       THEME
    ===================================================== */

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

    /* =====================================================
    ANDROID PLAY STORE PROMOTION
    ===================================================== */
    function initAndroidPlayStore() {
        const section = document.getElementById(
            'settingAndroidPlayStore'
        );

        if (!section) return;

        const isAndroid = /Android/i.test(
            navigator.userAgent || ''
        );

        section.hidden = !isAndroid;
    }

    function initSettingPage() {
        updateThemeButtons();
        initAndroidPlayStore();
    }

    /* =====================================================
       LOGOUT CONFIRMATION
    ===================================================== */

    function confirmLogout() {
        const form = document.getElementById('settingLogoutForm');

        if (!form) return;

        // Pastikan SweetAlert2 sudah tersedia.
        if (typeof Swal === 'undefined') {
            console.error('SweetAlert2 belum dimuat.');
            return;
        }

        const isDark =
            document.documentElement.getAttribute('data-theme') === 'dark';

        Swal.fire({
            icon: 'warning',

            title: 'Konfirmasi Logout',

            html: `
                <div class="swal-logout-message">
                    Apakah Anda yakin ingin keluar dari akun
                    <strong>E-Absensi</strong>?
                </div>
            `,

            showCancelButton: true,

            confirmButtonText: `
                <i class="bi bi-box-arrow-right me-2"></i>
                Ya, Logout
            `,

            cancelButtonText: `
                <i class="bi bi-x-lg me-2"></i>
                Batal
            `,

            reverseButtons: true,
            focusCancel: true,
            allowOutsideClick: false,

            buttonsStyling: false,

            customClass: {
                popup: 'swal-eabsensi-popup',
                icon: 'swal-eabsensi-icon',
                title: 'swal-eabsensi-title',
                htmlContainer: 'swal-eabsensi-content',
                actions: 'swal-eabsensi-actions',
                confirmButton: 'swal-eabsensi-confirm',
                cancelButton: 'swal-eabsensi-cancel'
            },

            backdrop: 'rgba(0, 0, 0, 0.45)',

            didOpen: () => {
                // Menyesuaikan tema saat popup dibuka.
                document.querySelector('.swal2-popup')?.classList.toggle(
                    'swal-eabsensi-dark',
                    isDark
                );
            }

        }).then(result => {
            if (result.isConfirmed) {
                // Tetap menggunakan POST Laravel dengan CSRF token.
                form.submit();
            }
        });
    }

    /* =====================================================
       GLOBAL EVENT DELEGATION
    ===================================================== */

    document.addEventListener('click', function (event) {
        const target = event.target;

        if (!(target instanceof Element)) return;

        // Pilihan tema.
        const themeButton = target.closest('[data-theme-option]');

        if (themeButton) {
            applyTheme(themeButton.dataset.themeOption);
            return;
        }

        // Logout.
        const logoutButton = target.closest('#settingLogoutButton');

        if (logoutButton) {
            event.preventDefault();
            confirmLogout();
        }
    });

    /* =====================================================
       THEME INITIALIZATION
    ===================================================== */

    try {
        const savedTheme = localStorage.getItem(THEME_KEY);

        if (savedTheme === 'light' || savedTheme === 'dark') {
            document.documentElement.setAttribute('data-theme', savedTheme);
        }
    } catch (error) {
        console.warn('Preferensi tema tidak dapat dibaca.', error);
    }

    /* =====================================================
       LIVEWIRE NAVIGATION
    ===================================================== */

    document.addEventListener('livewire:navigated', initSettingPage);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initSettingPage, {
            once: true
        });
    } else {
        initSettingPage();
    }

})();
