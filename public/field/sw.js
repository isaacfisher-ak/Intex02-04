/*
 * Field service worker: keeps the staff shell available offline while avoiding
 * cached API responses and write requests, both of which could become stale or unsafe.
 */
const CACHE = 'srca-staff-shell-v11';

// These assets form the complete shell needed to open and use the field page offline.
const FILES = [
  '/field/',
  '/field/manifest.json',
  '/field/field.css',
  '/field/field-app.js',
  '/field/icons/srca-logo.png',
  '/field/icons/srca-leaf-sun-wave.png',
  '/field/icons/srca-field-mark-192.png',
  '/field/icons/srca-field-mark-512.png',
];

// Precache the shell during installation so an offline visit has no network dependency.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

// Remove older SRCA caches and immediately control existing open field pages.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('srca-') && key !== CACHE)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

// GET assets use a cache-first strategy; API and mutation requests always go to the network.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== location.origin ||
      url.pathname.startsWith('/field/api/') ||
      event.request.method !== 'GET') {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((hit) => hit || fetch(event.request).then((response) => {
      if (response.ok) {
        caches.open(CACHE).then((cache) => cache.put(event.request, response.clone()));
      }
      return response;
    }).catch(() => caches.match('/field/'))),
  );
});






