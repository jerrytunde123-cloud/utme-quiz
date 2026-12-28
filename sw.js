/* JAMB '27 — CBT Practice | offline app shell */
const CACHE_NAME = 'jamb27-cbt-v10';
const APP_SHELL = [
    './',
    './index.html',
    './css/base.css',
    './css/screens.css',
    './questions.js',
    './app.js',
    './fonts/fraunces-normal.woff2',
    './fonts/fraunces-italic-600.woff2',
    './fonts/manrope-normal.woff2',
    './manifest.webmanifest',
    './jamb-logo.png',
    './jamb-banner.jpg',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-maskable-512.png',
    './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(APP_SHELL))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    // Never cache API traffic calls (analytics must always hit the network).
    if (url.pathname.startsWith('/api/')) return;

    // Network-first for pages so updates show up immediately; fall back to the cached shell offline.
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then((response) => {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
                    return response;
                })
                .catch(() => caches.match('./index.html'))
        );
        return;
    }

    // Stale-while-revalidate for local assets.
    event.respondWith(
        caches.match(request).then((cached) => {
            const network = fetch(request)
                .then((response) => {
                    if (response && response.ok) {
                        const copy = response.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
                    }
                    return response;
                })
                .catch(() => cached);
            return cached || network;
        })
    );
});
