const CACHE_NAME = 'cet4-pwa-v38';
const BG_CACHE_NAME = 'cet4-bg-v1';
// Keep install precache lightweight (~310 KB) so SW installs instantly on mobile.
// Large book HTML files (words/phrases/cet6-words/cet6-phrases/kaoyan-words) are cached on-demand on first visit
// and served cache-first thereafter for instant startup.
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json?v=38',
  './icon-e-192.png',
  './icon-e-512.png',
  './bg/bg-01.jpg',
  './avatar-ox.jpg',
  './avatar-elephant.jpg',
  './avatar-bird.jpg',
  './avatar-dog.jpg',
  './cover-words.jpg',
  './cover-phrases.jpg',
  './cover-cet6-words.jpg',
  './cover-cet6-phrases.jpg',
  './cover-kaoyan-words.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(
        PRECACHE_URLS.map((u) => fetch(new Request(u, { cache: 'reload' })).then((res) => {
          if (res && res.ok) return cache.put(u, res);
        }).catch(() => null))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('cet4-') && k !== CACHE_NAME && k !== BG_CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Manifest: network-first so app name & icon updates take effect immediately
  if (url.pathname.endsWith('manifest.json')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        try {
          const networkRes = await fetch(new Request(req, { cache: 'no-cache' }));
          if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
            cache.put(req, networkRes.clone());
          }
          return networkRes;
        } catch {
          const cached = await cache.match(req, { ignoreSearch: true });
          return cached || new Response('{}', { status: 503 });
        }
      })
    );
    return;
  }

  const isHtml = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');

  // HTML pages: cache-first with background revalidation (instant open once cached;
  // new SW version bump automatically clears old CACHE_NAME and fetches fresh HTML)
  if (isHtml) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req, { ignoreSearch: true });
        const fetchPromise = fetch(req).then((networkRes) => {
          if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
            cache.put(req, networkRes.clone());
          }
          return networkRes;
        }).catch(() => null);

        if (cached) {
          event.waitUntil(fetchPromise);
          return cached;
        }
        const net = await fetchPromise;
        if (net) return net;
        return cache.match('./index.html') || new Response('Offline', { status: 503, statusText: 'Offline' });
      })
    );
    return;
  }

  const isWallpaper = /\/bg\/bg-\d+\.jpg$/i.test(url.pathname);
  if (isWallpaper) {
    event.respondWith(
      caches.open(BG_CACHE_NAME).then(async (bgCache) => {
        const cached = await bgCache.match(req, { ignoreSearch: true });
        if (cached) return cached;
        try {
          const networkRes = await fetch(req);
          if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
            bgCache.put(req, networkRes.clone());
          }
          return networkRes;
        } catch {
          const keys = await bgCache.keys();
          if (keys.length > 0) {
            const fallback = await bgCache.match(keys[Math.floor(Math.random() * keys.length)]);
            if (fallback) return fallback;
          }
          const coreCache = await caches.open(CACHE_NAME);
          const defBg = await coreCache.match('./bg/bg-01.jpg');
          if (defBg) return defBg;
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        }
      })
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const fetchPromise = fetch(req).then((networkRes) => {
        if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
          cache.put(req, networkRes.clone());
        }
        return networkRes;
      }).catch(() => null);

      if (cached) {
        event.waitUntil(fetchPromise);
        return cached;
      }
      const net = await fetchPromise;
      if (net) return net;
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    })
  );
});
