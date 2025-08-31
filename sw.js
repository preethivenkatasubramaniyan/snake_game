// Basic offline-first service worker for PWA Snake
const CACHE_NAME = 'pals-snake-v1';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './favicon.png',
  './manifest.webmanifest',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/maskable-256.png',
  './assets/audio/bg_music.wav',
  './assets/audio/powerup.wav',
  './assets/audio/hit.wav',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.map(k => k===CACHE_NAME?null:caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request).then(resp => {
      const copy = resp.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(e.request, copy));
      return resp;
    }).catch(()=> caches.match('./index.html')))
  );
});
