const CACHE_NAME = 'daymark-pwa-v1';
const CACHE_PREFIX = 'daymark-pwa-';
const MAX_CACHED_PHOTO_BYTES = 12 * 1024 * 1024;
const MAX_PHOTO_CACHE_BYTES = 48 * 1024 * 1024;
const MAX_CACHED_PHOTOS = 12;
const APP_BASE = new URL('./', self.location.href).pathname;
const CORE_FILES = [
  './',
  './index.html',
  './styles.css',
  './premium.css',
  './app.js',
  './app-manifest.json',
  './daymark-icon.svg',
  './icons/daymark-192.png',
  './icons/daymark-512.png',
  './photos/manifest.json'
];

async function cachePhoto(request, response) {
  const type = response.headers.get('content-type') || '';
  const size = Number(response.headers.get('content-length'));
  if (!response.ok || !/^image\/(?:jpeg|png|webp|avif)/i.test(type) || !Number.isFinite(size) || size <= 0 || size > MAX_CACHED_PHOTO_BYTES) return;
  const cache = await caches.open(CACHE_NAME);
  await cache.put(request, response);
  const entries = (await cache.keys()).filter(key => {
    const path = new URL(key.url).pathname;
    return path.startsWith(`${APP_BASE}photos/`) && !path.endsWith('/photos/manifest.json');
  });
  let total = 0;
  const sizedEntries = [];
  for (const entry of entries) {
    const stored = await cache.match(entry);
    const bytes = Number(stored?.headers.get('content-length')) || 0;
    total += bytes; sizedEntries.push({ entry, bytes });
  }
  while (sizedEntries.length > MAX_CACHED_PHOTOS || total > MAX_PHOTO_CACHE_BYTES) {
    const oldest = sizedEntries.shift();
    await cache.delete(oldest.entry);
    total -= oldest.bytes;
  }
}

function networkFirst(event, request, fallbackKeys = [request]) {
  const network = fetch(request);
  const cacheUpdate = network.then(response => {
    if (response.ok) return caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
  }).catch(() => {});
  event.waitUntil(cacheUpdate);
  event.respondWith(network.catch(async () => {
    for (const key of fallbackKeys) {
      const cached = await caches.match(key);
      if (cached) return cached;
    }
    return Response.error();
  }));
}

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    networkFirst(event, request, [request, new URL('index.html', self.location.href).href]);
    return;
  }

  const isAppFile = url.pathname.startsWith(APP_BASE) && CORE_FILES.some(file => new URL(file, self.location.href).pathname === url.pathname);
  const isPhotoFile = url.pathname.startsWith(`${APP_BASE}photos/`);
  if (!isAppFile && !isPhotoFile) return;

  if (url.pathname.endsWith('/photos/manifest.json')) {
    networkFirst(event, request);
    return;
  }

  if (isPhotoFile) {
    const network = fetch(request);
    event.waitUntil(network.then(response => cachePhoto(request, response.clone())).catch(() => {}));
    event.respondWith(network.catch(async () => (await caches.match(request)) || Response.error()));
    return;
  }

  networkFirst(event, request);
});
