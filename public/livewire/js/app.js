
/* =========================================================
   E-ABSENSI INTERACTION
   Theme Manager / Sidebar / Clock / Dashboard

   Compatible:
   - Laravel 13
   - Livewire 4
   - wire:navigate
   - Light / Dark Theme
========================================================= */

(function () {
    'use strict';

    /* =====================================================
       GLOBAL CONFIGURATION
    ===================================================== */

    const STORAGE_THEME_KEY = 'eabsensi-theme';

    const THEME_LIGHT = 'light';
    const THEME_DARK = 'dark';

    const THEME_COLORS = {
        light: '#f3f6fc',
        dark: '#0c1425'
    };

    const html = document.documentElement;

    function getElement(id) {
        return document.getElementById(id);
    }

    /* =====================================================
       1. THEME MANAGER
    ===================================================== */
    function getStoredTheme() {
        try {
            const theme = localStorage.getItem(STORAGE_THEME_KEY);

            if ([THEME_LIGHT, THEME_DARK].includes(theme)) {
                return theme;
            }

            // Default pengguna baru adalah Light Mode.
            localStorage.setItem(STORAGE_THEME_KEY, THEME_LIGHT);

            return THEME_LIGHT;

        } catch (error) {
            console.warn('Tidak dapat membaca preferensi tema:', error);

            return THEME_LIGHT;
        }
    }

    function getPreferredTheme() {
        if (
            window.matchMedia &&
            window.matchMedia('(prefers-color-scheme: dark)').matches
        ) {
            return THEME_DARK;
        }

        return THEME_LIGHT;
    }

    function getCurrentTheme() {
        return html.getAttribute('data-theme') || THEME_LIGHT;
    }

    function syncThemeControls() {
        const theme = getCurrentTheme();

        const icon = getElement('themeIcon');
        const text = getElement('themeText');

        if (icon) {
            icon.className = theme === THEME_DARK
                ? 'bi bi-sun'
                : 'bi bi-moon-stars';
        }

        if (text) {
            text.textContent = theme === THEME_DARK
                ? 'Mode Terang'
                : 'Mode Gelap';
        }

        const metaTheme = document.querySelector(
            'meta[name="theme-color"]'
        );

        if (metaTheme) {
            metaTheme.setAttribute(
                'content',
                THEME_COLORS[theme] || THEME_COLORS.light
            );
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Apply Theme
    |--------------------------------------------------------------------------
    | persist = menyimpan pilihan pengguna.
    | transition = mengaktifkan animasi saat pengguna mengganti tema.
    */

    function applyTheme(theme, options = {}) {
        if (![THEME_LIGHT, THEME_DARK].includes(theme)) {
            return;
        }

        const persist = options.persist !== false;
        const transition = options.transition === true;

        const currentTheme = getCurrentTheme();

        // Simpan preferensi sebelum mengubah atribut HTML.
        if (persist) {
            try {
                localStorage.setItem(STORAGE_THEME_KEY, theme);
            } catch (error) {
                console.warn('Gagal menyimpan preferensi tema:', error);
            }
        }

        if (currentTheme !== theme) {
            if (transition) {
                html.classList.add('theme-transition');
            }

            html.setAttribute('data-theme', theme);

            if (transition) {
                window.clearTimeout(window.__eabsensiThemeTransitionTimer);

                window.__eabsensiThemeTransitionTimer = window.setTimeout(
                    function () {
                        html.classList.remove('theme-transition');
                    },
                    250
                );
            } else {
                html.classList.remove('theme-transition');
            }
        }

        syncThemeControls();
    }

    /*
    |--------------------------------------------------------------------------
    | Restore Theme
    |--------------------------------------------------------------------------
    | localStorage merupakan sumber preferensi utama.
    | Atribut HTML hanya mencerminkan preferensi tersebut.
    */
    function restoreTheme() {
        const savedTheme = getStoredTheme();

        // Selalu gunakan tema tersimpan.
        // Jika belum ada, getStoredTheme() akan mengembalikan light.
        const theme = savedTheme || THEME_LIGHT;

        if (getCurrentTheme() !== theme) {
            applyTheme(theme, {
                persist: true,
                transition: false
            });
        } else {
            syncThemeControls();
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Theme Toggle
    |--------------------------------------------------------------------------
    | Menggunakan event delegation agar tetap bekerja ketika
    | tombol diganti oleh navigasi Livewire.
    */

    function initThemeToggle() {
        if (window.__eabsensiThemeClickInitialized) {
            return;
        }

        window.__eabsensiThemeClickInitialized = true;

        document.addEventListener('click', function (event) {
            const target = event.target;

            if (!(target instanceof Element)) {
                return;
            }

            const toggle = target.closest('#themeToggle');

            if (!toggle) {
                return;
            }

            event.preventDefault();

            const currentTheme = getCurrentTheme();

            const nextTheme = currentTheme === THEME_DARK
                ? THEME_LIGHT
                : THEME_DARK;

            applyTheme(nextTheme, {
                persist: true,
                transition: true
            });
        });
    }

    /*
    |--------------------------------------------------------------------------
    | Livewire Navigation
    |--------------------------------------------------------------------------
    | Setelah navigasi, pastikan tema dipulihkan dari localStorage.
    */

    function initThemeNavigation() {
        if (window.__eabsensiThemeNavigateInitialized) {
            return;
        }

        window.__eabsensiThemeNavigateInitialized = true;

        document.addEventListener('livewire:navigating', function () {
            // Jangan biarkan animasi tema manual terbawa navigasi.
            html.classList.remove('theme-transition');
        });

        document.addEventListener('livewire:navigated', function () {
            restoreTheme();
        });
    }

    /*
    |--------------------------------------------------------------------------
    | Mutation Observer
    |--------------------------------------------------------------------------
    | Memantau atribut data-theme pada HTML.
    |
    | Jika Livewire atau script lain mengubah tema menjadi light
    | padahal preferensi pengguna dark, tema akan dipulihkan.
    */

    function initThemeObserver() {
        if (window.__eabsensiThemeObserver) {
            return;
        }

        let restoring = false;

        const observer = new MutationObserver(function (mutations) {
            if (restoring) {
                return;
            }

            const themeChanged = mutations.some(function (mutation) {
                return (
                    mutation.type === 'attributes' &&
                    mutation.attributeName === 'data-theme'
                );
            });

            if (!themeChanged) {
                return;
            }

            const savedTheme = getStoredTheme();

            if (!savedTheme) {
                syncThemeControls();
                return;
            }

            if (getCurrentTheme() !== savedTheme) {
                restoring = true;

                applyTheme(savedTheme, {
                    persist: false,
                    transition: false
                });

                restoring = false;
            } else {
                syncThemeControls();
            }
        });

        observer.observe(html, {
            attributes: true,
            attributeFilter: ['data-theme']
        });

        window.__eabsensiThemeObserver = observer;
    }

    /*
    |--------------------------------------------------------------------------
    | Storage Synchronization
    |--------------------------------------------------------------------------
    | Jika tema berubah pada tab browser lain, tab ini ikut menyesuaikan.
    */

    function initThemeStorageSync() {
        if (window.__eabsensiThemeStorageInitialized) {
            return;
        }

        window.__eabsensiThemeStorageInitialized = true;

        window.addEventListener('storage', function (event) {
            if (event.key !== STORAGE_THEME_KEY) {
                return;
            }

            if ([THEME_LIGHT, THEME_DARK].includes(event.newValue)) {
                applyTheme(event.newValue, {
                    persist: false,
                    transition: false
                });
            }
        });
    }

    function initTheme() {
        restoreTheme();

        initThemeToggle();
        initThemeNavigation();
        initThemeObserver();
        initThemeStorageSync();
    }

    /* =====================================================
       2. SIDEBAR MOBILE
    ===================================================== */

    function initSidebar() {
        const sidebar = getElement('appSidebar');
        const backdrop = getElement('sidebarBackdrop');

        const openButton = getElement('sidebarOpen');
        const closeButton = getElement('sidebarClose');

        if (!sidebar || !backdrop) {
            return;
        }

        // Hindari pemasangan listener berulang.
        if (sidebar.dataset.initialized === 'true') {
            return;
        }

        sidebar.dataset.initialized = 'true';

        function openSidebar() {
            sidebar.classList.add('is-open');
            backdrop.classList.add('is-visible');

            document.body.style.overflow = 'hidden';
        }

        function closeSidebar() {
            sidebar.classList.remove('is-open');
            backdrop.classList.remove('is-visible');

            document.body.style.overflow = '';
        }

        openButton?.addEventListener('click', openSidebar);

        closeButton?.addEventListener('click', closeSidebar);

        backdrop.addEventListener('click', closeSidebar);

        sidebar.querySelectorAll('a').forEach(function (link) {
            link.addEventListener('click', function () {
                if (window.innerWidth <= 760) {
                    closeSidebar();
                }
            });
        });

        // Simpan referensi untuk kebutuhan cleanup.
        sidebar.__eabsensiCloseSidebar = closeSidebar;

        if (!window.__eabsensiSidebarGlobalEvents) {
            window.__eabsensiSidebarGlobalEvents = true;

            document.addEventListener('keydown', function (event) {
                if (event.key !== 'Escape') {
                    return;
                }

                const activeSidebar = getElement('appSidebar');

                activeSidebar?.__eabsensiCloseSidebar?.();
            });

            window.addEventListener('resize', function () {
                if (window.innerWidth > 760) {
                    const activeSidebar = getElement('appSidebar');

                    activeSidebar?.__eabsensiCloseSidebar?.();
                }
            });
        }
    }

    /* =====================================================
       3. LIVE CLOCK
    ===================================================== */

    function initClock() {
        // Pastikan hanya ada satu interval jam secara global.
        if (window.__eabsensiClockInterval) {
            return;
        }

        const formatter = new Intl.DateTimeFormat('id-ID', {
            timeZone: 'Asia/Jakarta',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        });

        function updateClock() {
            const clock = getElement('liveClock');

            if (!clock) {
                return;
            }

            clock.textContent = formatter.format(new Date());
        }

        updateClock();

        window.__eabsensiClockInterval = window.setInterval(
            updateClock,
            1000
        );
    }

    /* =====================================================
       4. STAT CARD ANIMATION
    ===================================================== */

    function initStatAnimation() {
        const counters = document.querySelectorAll(
            '.stat-value[data-count]:not([data-animated="true"])'
        );

        counters.forEach(function (counter) {
            const target = Number(counter.dataset.count);

            if (!Number.isFinite(target) || target < 0) {
                return;
            }

            counter.dataset.animated = 'true';

            const duration = 650;
            const startTime = performance.now();

            function animate(now) {
                const progress = Math.min(
                    (now - startTime) / duration,
                    1
                );

                const eased = 1 - Math.pow(1 - progress, 3);

                const current = Math.round(target * eased);

                counter.textContent = current.toLocaleString('id-ID');

                if (progress < 1) {
                    requestAnimationFrame(animate);
                }
            }

            counter.textContent = '0';

            requestAnimationFrame(animate);
        });
    }

    /* =====================================================
       5. APPLICATION INITIALIZATION
    ===================================================== */

    function init() {
        initTheme();
        initSidebar();
        initClock();
        initStatAnimation();
    }

    /*
    |--------------------------------------------------------------------------
    | First Page Load
    |--------------------------------------------------------------------------
    */

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, {
            once: true
        });
    } else {
        init();
    }

    /*
    |--------------------------------------------------------------------------
    | Livewire Navigation
    |--------------------------------------------------------------------------
    | Hanya inisialisasi komponen yang membutuhkan DOM baru.
    | Theme Manager tidak dibuat ulang karena sudah global.
    */

    document.addEventListener('livewire:navigated', function () {
        initSidebar();
        initClock();
        initStatAnimation();
    });

})();
