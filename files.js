// Shared by the page and the service worker. Run `npm run stamp` after any change.
self.VERSION = 'c4c1f16b29';
self.FILES = [
  './',
  'style.css',
  'files.js',
  'manifest.webmanifest',
  'js/app.js',
  'js/core.js',
  'js/words.js',
  'fonts/b612-400.woff2',
  'fonts/b612-700.woff2',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-512.png',
];
self.CACHE = 'row-games-' + self.VERSION;

// The version in each address gets past older copies held by the browser or the web host.
// addAll is all-or-nothing, so a dropped connection never leaves half an app.
self.saveFiles = async () => {
  const cache = await caches.open(self.CACHE);
  await cache.addAll(self.FILES.map((f) => new Request(`${f}?v=${self.VERSION}`, { cache: 'reload' })));
};

self.findFile = async (request) => (await caches.open(self.CACHE)).match(request, { ignoreSearch: true });
