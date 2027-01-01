const CACHE_NAME = 'cet4-pwa-v56';
const BG_CACHE_NAME = 'cet4-bg-v1';
const SCOPE = self.registration.scope;
const BOOKS = new Map([
  ['words.html', '四级高频单词'],
  ['phrases.html', '四级高频词组'],
  ['cet6-words.html', '六级高频单词'],
  ['cet6-phrases.html', '六级高频词组'],
  ['kaoyan-words.html', '考研大纲单词']
]);
const ASSETS = [
  'newsreader.woff2', 'newsreader-italic.woff2',
  'manifest.json?v=46', 'sun-e-32.png', 'sun-e-192.png', 'sun-e-512.png',
  'sun-e-mask-192.png', 'sun-e-mask-512.png', 'sun-e-touch-180.png', 'bg/bg-01.jpg',
  'avatar-ox.jpg', 'avatar-elephant.jpg', 'avatar-bird.jpg', 'avatar-dog.jpg',
  'cover-words.jpg', 'cover-phrases.jpg', 'cover-cet6-words.jpg',
  'cover-cet6-phrases.jpg', 'cover-kaoyan-words.jpg'
];

function bookName(url) {
  if (!url.startsWith(SCOPE)) return null;
  const name = url.slice(SCOPE.length).split(/[?#]/, 1)[0];
  return BOOKS.has(name) ? name : null;
}

async function oldVersions() {
  return (await caches.keys()).filter(key => /^cet4-pwa-v\d+(?:-r\d+)?$/.test(key) && key !== CACHE_NAME);
}

async function install() {
  const cache = await caches.open(CACHE_NAME);
  // The first navigation predates SW control. Include its actual URL so the HTTP
  // cache can supply the response, even when the first book isn't words.html.
  const books = new Map();
  for (const client of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) {
    const name = bookName(client.url);
    if (name) books.set(name, client.url);
  }
  // Keep previously opened books available across updates. Do not download
  // unopened books or duplicate a book for mode=learn, mode=speed and plan=1.
  for (const key of await oldVersions()) {
    const previous = await caches.open(key);
    for (const request of await previous.keys()) {
      const name = bookName(request.url);
      if (name && !books.has(name)) books.set(name, request.url);
    }
  }
  const updating = !!self.registration.active;
  await Promise.all([
    cache.addAll(['themes.css?v=50', 'lookup.js?v=55', 'scenes.js?v=47', 'themes.js?v=49', 'study45.js?v=56', 'progress-store.js?v=55', 'backup.js?v=55', 'app.js?v=56', 'study45.css?v=45'].map(path => new Request(path, { cache: 'no-cache' }))),
    cache.add(new Request('index.html', { cache: 'no-cache' })),
    ...Array.from(books, async ([name, url]) => {
      const response = await fetch(url, { cache: updating ? 'no-cache' : 'default' });
      if (response.status !== 200 || response.type !== 'basic') throw new Error(name);
      await cache.put(name, response);
    }),
    ...ASSETS.map(path => cache.add(new Request(path, { cache: 'no-cache' })).catch(() => {}))
  ]);
  await self.skipWaiting();
}

self.addEventListener('install', event => event.waitUntil(install()));

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await oldVersions()) {
      const cache = await caches.open(key);
      // GitHub Pages projects on the same origin share Cache Storage.
      const requests = await cache.keys();
      if (requests.every(req => req.url.startsWith(SCOPE))) await caches.delete(key);
      else await Promise.all(requests.filter(req => req.url.startsWith(SCOPE)).map(req => cache.delete(req)));
    }
    await self.clients.claim();
  })());
});

async function wallpaper(req) {
  const cache = await caches.open(BG_CACHE_NAME);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.status === 200 && res.type === 'basic') {
      await cache.put(req, res.clone()).catch(() => {});
      return res;
    }
  } catch {}
  const keys = (await cache.keys()).filter(key => key.url.startsWith(SCOPE));
  if (keys.length) return cache.match(keys[Math.floor(Math.random() * keys.length)]);
  return (await (await caches.open(CACHE_NAME)).match('bg/bg-01.jpg')) || new Response('Offline', { status: 503 });
}

async function offlineBook(cache) {
  // Returning index.html here would redirect straight back to the missing book.
  const names = (await cache.keys()).map(req => bookName(req.url)).filter(Boolean);
  const links = names.map(name => '<p><a href="./' + name + '">' + BOOKS.get(name) + '</a></p>').join('');
  return new Response('<!doctype html><html lang="zh-CN"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>就背单词</title>' +
    '<style>body{margin:12vh auto;padding:0 26px;max-width:440px;background:#f5f7f2;color:#19352f;font:16px/1.65 system-ui,sans-serif}img{border-radius:14px}h1{font-size:24px;margin:16px 0 4px}p{margin:0 0 10px}h2{font-size:16px;margin-top:32px}a{display:block;padding:12px 18px;background:#e1ede6;color:#095849;text-decoration:none;border-radius:12px}button{padding:12px 24px;font:inherit;background:#105e51;color:white;border:0;border-radius:12px;cursor:pointer}</style>' +
    '<main><img src="./sun-e-192.png" alt="就背单词" width="54" height="54"><h1>这本词书尚未缓存</h1><p>联网后重新打开，即可下载到设备。</p><button onclick="location.reload()">重新加载</button>' +
    (links ? '<h2>已缓存的词书</h2>' + links : '') + '</main></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

// Cache whole pronunciation clips on demand. Mobile players often request
// a byte range, and Cache Storage cannot store a partial 206 response.
const loadingVoices = new Map();
async function loadVoice(url) {
  const res = await fetch(url);
  if (res.status === 200) {
    const cache = await caches.open('cet4-us56');
    await cache.put(url,res.clone()).catch(()=>{});
  }
  return res;
}
async function voiceResponse(req) {
  const cache = await caches.open('cet4-us56');
  let res = await cache.match(req.url);
  if (!res) {
    // A tap can arrive while the same clip is still being prefetched.
    if (!loadingVoices.has(req.url)) {
      loadingVoices.set(req.url, loadVoice(req.url).finally(()=>loadingVoices.delete(req.url)));
    }
    try {
      res = (await loadingVoices.get(req.url)).clone();
      if (res.status !== 200) return res;
    } catch (error) {
      // Keep earlier offline downloads usable until each new recording arrives.
      const old = new URL(req.url);
      old.pathname = old.pathname.replace(/\/us56\//,'/us55/');
      res = await caches.match(old.href,{cacheName:'cet4-us55'});
      if (!res) throw error;
    }
  }
  const range = req.headers.get('Range');
  if (!range) return res;
  const match = /^bytes=(\d+)-(\d*)$/.exec(range);
  if (!match) return res;
  const buf = await res.arrayBuffer(), size = buf.byteLength;
  const start = Number(match[1]), end = match[2] ? Math.min(size-1,Number(match[2])) : size-1;
  if (start > end) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  return new Response(buf.slice(start,end+1),{status:206,headers:{
    'Content-Type':'audio/mpeg','Content-Length':String(end-start+1),
    'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+size
  }});
}


self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(SCOPE)) return;
  const path = req.url.slice(SCOPE.length).split('?', 1)[0];
  if (/^us56\/\d\/\d+-[01]\.mp3$/.test(path)) {
    event.respondWith(voiceResponse(req));
    return;
  }
  if (/^bg\/bg-\d+\.jpg$/i.test(path)) {
    event.respondWith(wallpaper(req));
    return;
  }

  const name = bookName(req.url);
  const isManifest = path === 'manifest.json';
  const key = name || (!path ? 'index.html' : req);
  const opened = caches.open(CACHE_NAME);
  const hit = opened.then(cache => cache.match(key, { ignoreSearch: true }));
  // Keep the worker alive through the cache write, even for a cache hit.
  const network = (isManifest ? fetch(req, { cache: 'no-cache' }) : fetch(req)).catch(() => null);
  const refreshed = network.then(res => {
    if (res && res.status === 200 && res.type === 'basic') {
      const copy = res.clone();
      return opened.then(cache => cache.put(key, copy));
    }
  });
  event.waitUntil(refreshed.catch(() => {}));
  event.respondWith((async () => {
    const cached = await hit;
    if (cached && !isManifest) return cached;
    const res = await network;
    if (res && res.ok) return res;
    if (cached) return cached;
    if (res) return res;
    if (name) return offlineBook(await opened);
    return new Response(isManifest ? '{}' : 'Offline', { status: 503 });
  })());
});
