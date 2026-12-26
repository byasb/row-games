// Set by `npm run stamp`. A new value here is what tells phones there is an update.
const STAMP = 'c4c1f16b29';
importScripts(`files.js?v=${STAMP}`);

self.addEventListener('install', (event) => {
  event.waitUntil(saveFiles().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('row-games-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const key = request.mode === 'navigate' ? './' : request;
  event.respondWith(findFile(key).then((hit) => hit || fetch(request)));
});
