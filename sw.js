const STATIC_CACHE = 'static-v6';
const RUNTIME_CACHE = 'runtime-v1';

const STATIC_ASSETS = [
  './',
  './index.html',
  './assets/css/styles.css',
  './assets/manifest/manifest.json',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './js/main.js',
  './js/api/openmeteo.js',
  './js/api/metno.js',
  './js/api/openweather.js',
  './js/api/owm-config.js',
  './js/utils/units.js',
  './js/utils/time.js',
  './js/ui/hourlyChart.js',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js'
];

function isApi(url) {
  return /api\.open-meteo\.com|geocoding-api\.open-meteo\.com|api\.met\.no|api\.openweathermap\.org/.test(url);
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(STATIC_CACHE);
    await cache.addAll(STATIC_ASSETS);
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter(k => ![STATIC_CACHE, RUNTIME_CACHE].includes(k)).map(k => caches.delete(k))
    );
    self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  if (isApi(url.href)) {
    event.respondWith((async () => {
      try {
        const net = await fetch(req);
        const cache = await caches.open(RUNTIME_CACHE);
        cache.put(req, net.clone());
        return net;
      } catch {
        const cache = await caches.open(RUNTIME_CACHE);
        const hit = await cache.match(req);
        if (hit) return hit;
        return new Response(JSON.stringify({ error: 'offline' }), {
          headers: { 'Content-Type': 'application/json' }, status: 503
        });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(STATIC_CACHE);
    const hit = await cache.match(req);
    if (hit) return hit;
    try {
      const net = await fetch(req);
      cache.put(req, net.clone());
      return net;
    } catch (err) {
      if (req.mode === 'navigate') return cache.match('./index.html');
      throw err;
    }
  })());
});



