const VERSION = '__VERSION__';
const FILES = __FILES__;
const PREFIX = 'forkids-';
const CACHE = PREFIX + VERSION;
const ON_DEMAND = `${PREFIX}on-demand`;
const root = new URL('./', self.location).href;
// 단원과 획순은 하나쯤 못 받아도 설치를 마치고, 그 파일은 처음 열 때 다시 받습니다.
const LATER = /(?:units|strokes|kanji|titles|words|spelling|figures|quiz-items)-/;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const get = async (file) => {
      const kept = file.startsWith('assets/') && await caches.match(file);
      if (kept) return cache.put(file, kept);
      return cache.add(new Request(file, { cache: file.startsWith('assets/') ? 'default' : 'reload' }));
    };
    await Promise.all(FILES.filter((f) => !LATER.test(f)).map(get));
    await Promise.allSettled(FILES.filter((f) => LATER.test(f)).map(get));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE && n !== ON_DEMAND).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => { if (event.data === 'activate') self.skipWaiting(); });

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = request.url.split(/[?#]/)[0];
  if (request.method !== 'GET' || !url.startsWith(root)) return;
  const file = url.slice(root.length) || 'index.html';
  if (FILES.includes(file)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(file);
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok) event.waitUntil(cache.put(file, response.clone()));
      return response;
    })());
  } else if (file.startsWith('assets/')) {
    event.respondWith((async () => {
      const cache = await caches.open(ON_DEMAND);
      const hit = await cache.match(file);
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok) event.waitUntil(cache.put(file, response.clone()));
      return response;
    })());
  }
});
