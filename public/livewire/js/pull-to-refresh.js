
(() => {
    'use strict';

    // Hindari inisialisasi berulang ketika Livewire melakukan navigasi.
    if (window.PullToRefresh) return;

    const CONFIG = {
        threshold: 85,
        maxPull: 130,
        resistance: 0.45,
        reloadDelay: 150,
    };

    let startY = 0;
    let currentPull = 0;
    let isPulling = false;
    let isReloading = false;

    let indicator = null;
    let icon = null;
    let label = null;

    function createIndicator() {
        if (indicator) return;

        const style = document.createElement('style');

        style.textContent = `
            #pull-refresh-indicator {
                position: fixed;
                top: 0;
                left: 50%;
                z-index: 99999;
                width: 48px;
                height: 48px;
                margin-top: -58px;
                transform: translateX(-50%);
                display: flex;
                align-items: center;
                justify-content: center;
                border-radius: 50%;
                background: var(--bs-body-bg, #fff);
                color: var(--bs-primary, #0d6efd);
                box-shadow: 0 3px 15px rgba(0,0,0,.12);
                transition: margin-top .2s ease, opacity .2s ease;
                opacity: 0;
                pointer-events: none;
            }

            #pull-refresh-indicator svg {
                width: 23px;
                height: 23px;
                transition: transform .15s ease;
            }

            #pull-refresh-indicator.refreshing svg {
                animation: pullRefreshSpin .8s linear infinite;
            }

            @keyframes pullRefreshSpin {
                to { transform: rotate(360deg); }
            }

            #pull-refresh-indicator.visible {
                opacity: 1;
            }

            @media (prefers-reduced-motion: reduce) {
                #pull-refresh-indicator {
                    transition: none;
                }
            }
        `;

        document.head.appendChild(style);

        indicator = document.createElement('div');
        indicator.id = 'pull-refresh-indicator';

        indicator.innerHTML = `
            <svg viewBox="0 0 24 24"
                 fill="none"
                 stroke="currentColor"
                 stroke-width="2"
                 stroke-linecap="round"
                 stroke-linejoin="round">
                <path d="M20 11a8.1 8.1 0 0 0-14.9-4L3 10"/>
                <path d="M3 4v6h6"/>
            </svg>
        `;

        document.body.appendChild(indicator);

        icon = indicator.querySelector('svg');
    }

    function showIndicator(pull) {
        const progress = Math.min(pull / CONFIG.threshold, 1);
        const offset = Math.min(pull, CONFIG.maxPull);

        indicator.style.marginTop = `${offset - 48}px`;
        indicator.style.opacity = String(Math.min(progress + 0.2, 1));
        indicator.classList.add('visible');

        icon.style.transform = `rotate(${progress * 180}deg)`;
    }

    function hideIndicator() {
        if (!indicator) return;

        indicator.classList.remove('visible', 'refreshing');
        indicator.style.marginTop = '-58px';
        indicator.style.opacity = '0';
        icon.style.transform = 'rotate(0deg)';
    }

    function onTouchStart(event) {
        if (isReloading || event.touches.length !== 1) return;

        if (window.scrollY > 0) return;

        // Jangan aktifkan ketika user sedang memilih teks atau
        // berinteraksi dengan elemen yang dapat digeser.
        if (event.target.closest(
            'input, textarea, select, [contenteditable="true"], ' +
            '.select2-container, .choices, .dropdown-menu, ' +
            '.modal, .offcanvas, [data-no-pull-refresh]'
        )) {
            return;
        }

        startY = event.touches[0].clientY;
        currentPull = 0;
        isPulling = true;
    }

    function onTouchMove(event) {
        if (!isPulling || isReloading) return;

        if (window.scrollY > 0) {
            isPulling = false;
            hideIndicator();
            return;
        }

        const currentY = event.touches[0].clientY;
        const deltaY = currentY - startY;

        if (deltaY <= 0) {
            currentPull = 0;
            hideIndicator();
            return;
        }

        // Hanya cegah overscroll ketika gesture memang pull-to-refresh.
        if (event.cancelable) {
            event.preventDefault();
        }

        currentPull = Math.min(
            deltaY * CONFIG.resistance,
            CONFIG.maxPull
        );

        showIndicator(currentPull);
    }

    function onTouchEnd() {
        if (!isPulling || isReloading) return;

        isPulling = false;

        if (currentPull >= CONFIG.threshold) {
            isReloading = true;

            indicator.classList.add('refreshing');
            indicator.style.marginTop = '12px';
            indicator.style.opacity = '1';

            setTimeout(() => {
                window.location.reload();
            }, CONFIG.reloadDelay);

            return;
        }

        hideIndicator();
        currentPull = 0;
    }

    function onTouchCancel() {
        isPulling = false;
        currentPull = 0;
        hideIndicator();
    }

    function init() {
        createIndicator();

        // passive:false diperlukan agar preventDefault dapat bekerja.
        document.addEventListener('touchstart', onTouchStart, {
            passive: true
        });

        document.addEventListener('touchmove', onTouchMove, {
            passive: false
        });

        document.addEventListener('touchend', onTouchEnd, {
            passive: true
        });

        document.addEventListener('touchcancel', onTouchCancel, {
            passive: true
        });
    }

    window.PullToRefresh = {
        init,
    };

    init();
})();
