
/* =========================================================
   E-ABSENSI INTERACTION
   Sidebar / Theme / Clock / Dashboard
========================================================= */

(function () {
    'use strict';

    const STORAGE_THEME_KEY = 'eabsensi-theme';

    function getElement(id) {
        return document.getElementById(id);
    }

    /* -----------------------------------------------------
       THEME
    ----------------------------------------------------- */

    function initTheme() {
        const html = document.documentElement;
        const toggle = getElement('themeToggle');
        const icon = getElement('themeIcon');
        const text = getElement('themeText');

        if (!toggle) return;

        function applyTheme(theme) {
            html.setAttribute('data-theme', theme);

            if (icon) {
                icon.className = theme === 'dark'
                    ? 'bi bi-sun'
                    : 'bi bi-moon-stars';
            }

            if (text) {
                text.textContent = theme === 'dark'
                    ? 'Mode Terang'
                    : 'Mode Gelap';
            }

            const metaTheme = document.querySelector(
                'meta[name="theme-color"]'
            );

            if (metaTheme) {
                metaTheme.setAttribute(
                    'content',
                    theme === 'dark' ? '#0c1425' : '#f3f6fc'
                );
            }
        }

        const savedTheme = localStorage.getItem(STORAGE_THEME_KEY);

        const preferredTheme = window.matchMedia &&
            window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light';

        applyTheme(savedTheme || preferredTheme);

        toggle.addEventListener('click', function () {
            const currentTheme = html.getAttribute('data-theme');
            const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';

            localStorage.setItem(STORAGE_THEME_KEY, nextTheme);
            applyTheme(nextTheme);
        });
    }

    /* -----------------------------------------------------
       SIDEBAR MOBILE
    ----------------------------------------------------- */

    function initSidebar() {
        const sidebar = getElement('appSidebar');
        const backdrop = getElement('sidebarBackdrop');

        const openButton = getElement('sidebarOpen');
        const closeButton = getElement('sidebarClose');

        if (!sidebar || !backdrop) return;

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

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape') {
                closeSidebar();
            }
        });

        window.addEventListener('resize', function () {
            if (window.innerWidth > 760) {
                closeSidebar();
            }
        });
    }

    /* -----------------------------------------------------
       LIVE CLOCK
    ----------------------------------------------------- */

    function initClock() {
        const clock = getElement('liveClock');

        if (!clock) return;

        const formatter = new Intl.DateTimeFormat('id-ID', {
            timeZone: 'Asia/Jakarta',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        });

        function updateClock() {
            clock.textContent = formatter.format(new Date());
        }

        updateClock();

        window.setInterval(updateClock, 1000);
    }

    /* -----------------------------------------------------
       STAT CARD ANIMATION
    ----------------------------------------------------- */

    function initStatAnimation() {
        const counters = document.querySelectorAll(
            '.stat-value[data-count]'
        );

        counters.forEach(function (counter) {
            const target = Number(counter.dataset.count);

            if (!Number.isFinite(target) || target < 0) return;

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

    /* -----------------------------------------------------
       INITIALIZATION
    ----------------------------------------------------- */

    function init() {
        initTheme();
        initSidebar();
        initClock();
        initStatAnimation();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, {
            once: true
        });
    } else {
        init();
    }

})();
