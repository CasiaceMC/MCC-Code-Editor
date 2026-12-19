const CACHE_NAME = 'casiacemc-app-v8';

const FILES_TO_CACHE = [
  './',
  './index.html',
  './main.css',
  './main.js',
  './editor-overlays.js',
  './files-panel.js',
  './settings-panel.js',
  './keyboard-toolbar.js',
  './storage.js',
  './touch-input.js',
  './archiver/world-Archiver.js',
  './archiver/world-Archiver-worker.js',
  './assets/languages/javascript/jsCode-Helper.js',
  './assets/languages/json/jsonCode-Helper.js',
  './assets/languages/text/txt-Helper.js',
  './test_world/level.dat',
  './test_world/world_behavior_packs.json',
  './test_world/world_resource_packs.json',
  './test_world/db/000003.log',
  './test_world/db/CURRENT',
  './test_world/db/MANIFEST-000002'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(FILES_TO_CACHE))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (!url.protocol.startsWith('http')) return;
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return networkResponse;
      });
    })
  );
});