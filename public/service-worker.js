const CACHE_NAME = 'eabsensi-static-v2';
const OFFLINE_URL = '/offline';

const STATIC_DESTINATIONS = [
    'style',
    'script',
    'font',
    'image'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.add(OFFLINE_URL))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys => {
            return Promise.all(
                keys
                    .filter(key => key.startsWith('eabsensi-static-'))
                    .filter(key => key !== CACHE_NAME)
                    .map(key => caches.delete(key))
            );
        }).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const request = event.request;
    const url = new URL(request.url);

    // Hanya request GET.
    if (request.method !== 'GET') return;

    // Jangan menyimpan resource dari origin lain.
    if (url.origin !== self.location.origin) return;

    // Jangan cache endpoint API, Livewire, atau autentikasi.
    if (
        url.pathname.startsWith('/api/') ||
        url.pathname.startsWith('/livewire/') ||
        url.pathname.startsWith('/login') ||
        url.pathname.startsWith('/logout') ||
        url.pathname.startsWith('/absensi/aksi')
    ) {
        return;
    }

    // Halaman HTML selalu diambil dari server.
    // Saat offline, tampilkan halaman offline statis.
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request).catch(() => caches.match(OFFLINE_URL))
        );

        return;
    }

    // Cache hanya aset statis.
    if (!STATIC_DESTINATIONS.includes(request.destination)) {
        return;
    }

    // Jangan cache URL dengan query string dinamis.
    if (url.search) return;

    // =====================================================
    // JAVASCRIPT: NETWORK FIRST
    // =====================================================

    if (request.destination === 'script') {
        event.respondWith(
            (async () => {
                const cache = await caches.open(CACHE_NAME);

                try {
                    const response = await fetch(request);

                    if (
                        response &&
                        response.ok &&
                        response.type === 'basic' &&
                        !response.headers.has('Set-Cookie')
                    ) {
                        await cache.put(
                            request,
                            response.clone()
                        );
                    }

                    return response;

                } catch (error) {
                    const cached = await cache.match(request);

                    if (cached) {
                        return cached;
                    }

                    throw error;
                }
            })()
        );

        return;
    }

    event.respondWith(
        caches.open(CACHE_NAME).then(async cache => {
            const cached = await cache.match(request);

            const networkRequest = fetch(request).then(response => {
                if (
                    response &&
                    response.ok &&
                    response.type === 'basic' &&
                    !response.headers.has('Set-Cookie')
                ) {
                    cache.put(request, response.clone());
                }

                return response;
            });

            // Gunakan cache jika tersedia sambil memperbarui aset.
            if (cached) {
                event.waitUntil(networkRequest.catch(() => {}));
                return cached;
            }

            return networkRequest;
        })
    );
});
