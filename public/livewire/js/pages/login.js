
(function () {
    'use strict';

    if (window.EAbsensiLoginInitialized) return;
    window.EAbsensiLoginInitialized = true;

    const html = document.documentElement;
    const THEME_KEY = 'eabsensi-theme';

    function applyTheme(theme) {
        const selectedTheme = theme === 'dark' ? 'dark' : 'light';

        html.setAttribute('data-theme', selectedTheme);

        try {
            localStorage.setItem(THEME_KEY, selectedTheme);
        } catch (error) {
            console.warn('Tidak dapat menyimpan preferensi tema.', error);
        }

        const themeColor = document.querySelector('meta[name="theme-color"]');

        if (themeColor) {
            themeColor.setAttribute(
                'content',
                selectedTheme === 'dark' ? '#101522' : '#f4f7fb'
            );
        }
    }

    function initTheme() {
        document.addEventListener('click', function (event) {
            const toggle = event.target.closest('[data-login-theme-toggle]');

            if (!toggle) return;

            const currentTheme = html.getAttribute('data-theme');
            applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
        });
    }

    function initPasswordToggle() {
        document.addEventListener('click', function (event) {
            const button = event.target.closest('[data-password-toggle]');

            if (!button) return;

            const input = document.getElementById('loginPassword');

            if (!input) return;

            const icon = button.querySelector('i');
            const isPassword = input.type === 'password';

            input.type = isPassword ? 'text' : 'password';

            button.setAttribute(
                'aria-label',
                isPassword ? 'Sembunyikan password' : 'Tampilkan password'
            );

            if (icon) {
                icon.className = isPassword ? 'bi bi-eye-slash' : 'bi bi-eye';
            }

            input.focus();
        });
    }

    function initCapsLock() {
        const passwordInput = document.getElementById('loginPassword');
        const warning = document.getElementById('loginCapsWarning');

        if (!passwordInput || !warning) return;

        function checkCapsLock(event) {
            if (
                typeof event.getModifierState !== 'function'
            ) {
                return;
            }

            warning.hidden = !event.getModifierState('CapsLock');
        }

        passwordInput.addEventListener('keydown', checkCapsLock);
        passwordInput.addEventListener('keyup', checkCapsLock);

        passwordInput.addEventListener('blur', function () {
            warning.hidden = true;
        });
    }

    function initAutofill() {
        function unlockCredentialInputs() {
            const inputs = document.querySelectorAll(
                'input[autocomplete="username"], ' +
                'input[autocomplete="current-password"], ' +
                'input[data-autofill-unlock]'
            );

            inputs.forEach(input => {
                if (input.hasAttribute('readonly')) {
                    input.removeAttribute('readonly');
                }
            });
        }

        // Buka kedua input sebelum browser menampilkan pilihan autofill.
        document.addEventListener('pointerdown', function (event) {
            const input = event.target.closest(
                'input[autocomplete="username"], ' +
                'input[autocomplete="current-password"], ' +
                'input[data-autofill-unlock]'
            );

            if (input) {
                unlockCredentialInputs();
            }
        }, true);

        // Mendukung navigasi menggunakan keyboard.
        document.addEventListener('focusin', function (event) {
            const input = event.target.closest(
                'input[autocomplete="username"], ' +
                'input[autocomplete="current-password"], ' +
                'input[data-autofill-unlock]'
            );

            if (input) {
                unlockCredentialInputs();
            }
        }, true);
    }

    function init() {
        initTheme();
        initPasswordToggle();
        initCapsLock();
        initAutofill();
    }

    init();

})();
