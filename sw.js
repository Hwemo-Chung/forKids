const VERSION = '2e091848a7a5';
const FILES = ["assets/gowun-latin-CJ8Ka_ho.woff2","assets/gowun-text-C68R4872.woff2","assets/index-Bzv_2AuF.css","assets/index-CwwdQdVM.js","assets/kanji-g1-z8B0hVkU.js","assets/kanji-g2-CKX39o7_.js","assets/kanji-g3-BD9RWPbP.js","assets/kanji-g4-CJFz-XGd.js","assets/kanji-g5-DmCIYf66.js","assets/kanji-g6-D-aJSXxe.js","assets/klee-kana-bwyupPqx.woff2","assets/klee-kanji-CuYassai.woff2","assets/klee-latin-CKjfZOZU.woff2","assets/quiz-items-CPpD3H-g.js","assets/spelling-g1-2kC3Pkh0.js","assets/spelling-g2-D1DC81No.js","assets/spelling-g3-D2RnsT4P.js","assets/spelling-g4-DmuU5w0j.js","assets/spelling-g5-KHaaTmg6.js","assets/spelling-g6-D_FAdrTK.js","assets/strokes-kana-DHN0We2t.js","assets/strokes-kanji-g1-f20J5BiW.js","assets/strokes-kanji-g2-CaHtwOMJ.js","assets/strokes-kanji-g3-ggWQ4yX4.js","assets/strokes-kanji-g4-BzOLRPtg.js","assets/strokes-kanji-g5-EVwoE_Ft.js","assets/strokes-kanji-g6-DgvroyW9.js","assets/strokes-rest-BAvIC6NZ.js","assets/titles-1-nw2o8sYf.js","assets/titles-2-7zSzwhNE.js","assets/titles-3-B9RuMWqr.js","assets/titles-4-D6WXT9mn.js","assets/titles-5-CsqKPG0i.js","assets/titles-6-Cux4AvVY.js","assets/units-english-DVihgr44.js","assets/units-g1-korean-Db7cC22X.js","assets/units-g1-life-CEqnBZ4B.js","assets/units-g1-math-KNXLWl6M.js","assets/units-g1-writing-DifKswNv.js","assets/units-g2-korean-DB9WkpgH.js","assets/units-g2-life-B09-_tHk.js","assets/units-g2-math-hKcKmIfp.js","assets/units-g2-writing-YtwFp4xL.js","assets/units-g4-english-BeRedATR.js","assets/units-g4-korean-hkUG2V65.js","assets/units-g4-math-BdJMmtcx.js","assets/units-g4-science-DjO-qzB4.js","assets/units-g4-social-CYKB4nz9.js","assets/units-g4-writing-CvjzF6B0.js","assets/units-g5-english-D7c4vjj7.js","assets/units-g5-history-hvoeacYd.js","assets/units-g5-korean-BSRuXrrn.js","assets/units-g5-math-CrsSjKFA.js","assets/units-g5-science-CYrzdhax.js","assets/units-g5-social-B8fVkDKT.js","assets/units-g5-writing-DdW1nsNO.js","assets/units-g6-english-CR6W_XLQ.js","assets/units-g6-korean-puSLArsX.js","assets/units-g6-math-u8XKOhTN.js","assets/units-g6-science-B28Z6xgd.js","assets/units-g6-social-vtyAy7Ql.js","assets/units-g6-writing-CeXIkt1V.js","assets/units-history-_ACyeSsw.js","assets/units-korean-Bl_hdcFP.js","assets/units-math-BrxDw9Un.js","assets/units-science-EYIW4xXf.js","assets/units-social-uCzz8lwl.js","assets/units-writing-Ca4jsE9O.js","assets/words-g1-D462y5ZJ.js","assets/words-g2-hFOU1wI2.js","assets/words-g3-Difi5kjO.js","assets/words-g4-BqDxRVe5.js","assets/words-g5-CxLRo8Zh.js","assets/words-g6-DIFgBwk_.js","icons/180.png","icons/192.png","icons/512.png","index.html","manifest.webmanifest"];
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
