const CACHE = 'eisendo-v1';
const ASSETS = [
  '/eisendo/',
  '/eisendo/index.html',
  '/eisendo/static/js/main.chunk.js',
  '/eisendo/static/css/main.chunk.css',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS).catch(() => {}))
  );
});

self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request))
  );
});
