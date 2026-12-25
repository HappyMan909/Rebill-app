const CACHE_NAME = 'rema-pwa-v2';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/sounds/bill_01_balance.ogg',
  '/sounds/bill_02_twin.ogg',
  '/sounds/bill_03_lift.ogg',
  '/sounds/bill_04_clarity.ogg',
  '/sounds/bill_05_ease.ogg',
  '/sounds/bill_06_settled.ogg',
  '/sounds/bill_07_echo.ogg',
  '/sounds/bill_08_veil.ogg',
  '/sounds/bill_09_due.ogg',
  '/sounds/bill_10_seal.ogg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
