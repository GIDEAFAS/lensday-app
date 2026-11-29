// Offline support: the whole app is kept on the phone, so it also opens without a connection.
// The version placeholder below is replaced with the commit hash when the website is published;
// a new version makes the browser install this worker again and refresh the cache.
const VERSION = '6f6a0ecee9e70487b9716660be3ee45bacd9d19b';
const CACHE = `lensday-${VERSION}`;
const NETWORK_TIMEOUT_MS = 3000;
const OFFLINE_PAUSE_MS = 10_000;
const ASSETS = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'logic.js',
  'i18n.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('lensday-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  const scopePath = new URL(self.registration.scope).pathname;
  const navigation = request.mode === 'navigate';
  if (navigation && url.pathname !== scopePath && url.pathname !== `${scopePath}index.html`) return;

  event.respondWith(networkFirst(request, navigation ? 'index.html' : request));
});

// Network first: whenever the website is reachable the phone gets the latest version; otherwise the
// cached copy is used. Only this version's cache is read, never leftovers of other versions.
let offlineUntil = 0;

async function networkFirst(request, cacheKey) {
  const cache = await caches.open(CACHE);
  if (Date.now() >= offlineUntil) {
    try {
      const response = await fetchWithTimeout(request);
      if (response.ok && response.type === 'basic') {
        await cache.put(cacheKey, response.clone());
        return response;
      }
    } catch {
      // Unreachable or too slow: skip the network for the other files of this page load.
      offlineUntil = Date.now() + OFFLINE_PAUSE_MS;
    }
  }
  const cached = await cache.match(cacheKey, { ignoreSearch: true });
  return cached ?? fetch(request);
}

function fetchWithTimeout(request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NETWORK_TIMEOUT_MS);
  return fetch(request, { signal: controller.signal }).finally(() => clearTimeout(timer));
}
