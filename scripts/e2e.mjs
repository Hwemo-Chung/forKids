import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { preview } from 'vite';
import { chromium } from 'playwright';
import { ROOT, loadUnits, loadHangul, loadStrokes } from './lib.mjs';
import { accepts, answerKey, dictationKey, align, hint, sentences, soundKey } from '../web/src/text.js';
import { jamoParts, numberBox, numbersAt } from '../web/src/strokes.js';

assert.notEqual(answerKey('27'), answerKey('2.7'), '소수점을 지우면 안 됨');
assert.equal(answerKey(' 2.7. '), '2.7');
assert.equal(answerKey('２.７'), '2.7', '전각 숫자');
assert.equal(answerKey('우유'.normalize('NFD')), '우유', '풀어쓴 한글');
assert.equal(answerKey('1,000'), '1000');
for (const said of ['달팽이', '달팽이예요.', '달팽이입니다']) assert.ok(accepts(['달팽이'], said), `문장으로 쓴 답: ${said}`);
for (const said of ['금강산이에요', '금강산 입니다']) assert.ok(accepts(['금강산'], said), `문장으로 쓴 답: ${said}`);
for (const said of ['달팽', '예요', '달팽이가 아니에요', '개구리예요']) assert.ok(!accepts(['달팽이'], said), `틀린 답: ${said}`);
assert.ok(accepts(['멈춰요', '예요'], '예요'));
assert.deepEqual(sentences('그래서 4cm 7mm는 4.7cm라고 써요. 0.1은 "영 점 일"이에요.'), ['그래서 4cm 7mm는 4.7cm라고 써요.', '0.1은 "영 점 일"이에요.']);
assert.deepEqual(sentences('"가자!" 하고 말했어요. "좋아. 가자."'), ['"가자!" 하고 말했어요.', '"좋아.', '가자."']);
const hints = (want, got) => align(dictationKey(want), dictationKey(got)).map(hint).filter(Boolean);
assert.deepEqual(hints('노란 우산을 들어요.', '노란 우산을 들어요'), []);
assert.deepEqual(hints('노란 우산을 들어요.', '노란 산을 들어요.'), ['□ 자리에 빠진 글자가 있어요.']);
assert.deepEqual(hints('밥을 먹어요.', '바을 먹어요.'), ["'바' 자에 받침이 빠졌어요."]);
assert.deepEqual(hints('밥을 먹어요.', '밥을먹어요.'), ['∨ 자리는 띄어 써요.']);
assert.deepEqual(hints('개가 와요.', '게가 와요.'), ["'게' 자의 모음을 다시 보세요."]);
assert.equal(soundKey('개'), soundKey('게'));
const STROKES = { ㄱ: 1, ㄴ: 1, ㄷ: 2, ㄹ: 3, ㅁ: 3, ㅂ: 4, ㅅ: 2, ㅇ: 1, ㅈ: 3, ㅊ: 4, ㅋ: 2, ㅌ: 3, ㅍ: 4, ㅎ: 3, ㄲ: 2, ㄸ: 4, ㅃ: 8, ㅆ: 4, ㅉ: 6,
  ㄳ: 3, ㄵ: 4, ㄶ: 4, ㄺ: 4, ㄻ: 6, ㄼ: 7, ㄽ: 5, ㄾ: 6, ㄿ: 7, ㅀ: 6, ㅄ: 6, ㅏ: 2, ㅑ: 3, ㅓ: 2, ㅕ: 3, ㅗ: 2, ㅛ: 3, ㅜ: 2, ㅠ: 3, ㅡ: 1, ㅣ: 1,
  ㅐ: 3, ㅔ: 3, ㅒ: 4, ㅖ: 4, ㅘ: 4, ㅝ: 4, ㅚ: 3, ㅟ: 3, ㅢ: 2, ㅙ: 5, ㅞ: 5 };
for (const [j, n] of Object.entries(STROKES)) {
  const paths = jamoParts(j);
  assert.equal(paths.length, n, `${j} 획수`);
}
const covered = (paths, size) => numbersAt(paths, size).some(([x, y], i, all) => all.slice(0, i).some(([a, b], k) => {
  const [[w, tall], [w2, tall2]] = [numberBox(i, size), numberBox(k, size)];
  return Math.abs(x - a) < (w + w2) / 2 && Math.abs(y - b) < (tall + tall2) / 2;
}));
const drawings = [...Object.keys(STROKES).map((j) => [j, jamoParts(j)]), ...Object.entries(loadStrokes(loadUnits()))];
assert.deepEqual(drawings.filter(([, paths]) => [7, 9, 10].some((size) => (size !== 10 || paths.length <= 8) && covered(paths, size))).map(([c]) => c), [], '획 번호가 서로 가려짐');


const server = await preview({ configFile: false, root: `${ROOT}/web`, build: { outDir: '../dist' }, preview: { port: 4317, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 820, height: 1180 } });
const page = await context.newPage();
// 이 환경에는 음성이 없어서 말하기 요청을 기록하는 가짜 음성을 씁니다.
await page.addInitScript(() => {
  const voices = ['ko-KR', 'ja-JP', 'en-US'].map((lang) => ({ lang }));
  window.said = [];
  window.held = [];
  const synth = {
    getVoices: () => (sessionStorage.mute ? voices.slice(1) : voices),
    speak: (u) => { window.said.push([u.lang, u.text]); if (sessionStorage.hold) window.held.push(u); else setTimeout(() => { u.onstart(); u.onend(); }, 5); },
    cancel: () => window.held.splice(0).forEach((u) => u.onerror({ error: 'interrupted' })),
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth });
});
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(e.message));
page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
const base = 'http://localhost:4317/';
const open = async (tab, hash) => { await tab.goto(`${base}#${hash}`); await tab.waitForSelector(`#app[data-route="#${hash}"]`); };
const go = (hash) => open(page, hash);
const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

const units = loadUnits();
try {
  for (const width of [375, 820, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const u of units) {
      await go(`/u/${u.id}/read`);
      assert.ok((await overflow()) <= 0, `가로 넘침: ${u.id} ${width}px`);
    }
    for (const tab of ['words', 'ask', 'write', 'dict', 'quiz', 'kanji']) {
      await go(`/u/math-01/${tab}`);
      assert.ok((await overflow()) <= 0, `가로 넘침: ${tab} ${width}px`);
    }
    for (const hash of ['/', '/s/korean', '/hangul', '/hangul/h08', '/review', '/parent']) {
      await go(hash);
      assert.ok((await overflow()) <= 0, `가로 넘침: ${hash} ${width}px`);
    }
  }

  await page.setViewportSize({ width: 375, height: 800 });
  await go('/');
  await page.getByRole('button', { name: '큰 글씨' }).click();
  for (const hash of ['/', '/u/korean-12/read', '/u/korean-12/dict', '/u/korean-12/quiz', '/hangul/h08', '/parent']) {
    await go(hash);
    if (hash.endsWith('read')) {
      await page.getByRole('button', { name: '낱말 나누기' }).click();
      await page.locator('.word-pick').first().click();
    }
    assert.ok((await overflow()) <= 0, `큰 글씨 가로 넘침: ${hash}`);
  }
  await page.getByRole('button', { name: '큰 글씨' }).click();
  await go('/u/math-01/kanji');
  assert.ok(await page.locator('.tabs [aria-current]').evaluate((a) => { const r = a.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth; }), '고른 탭이 보임');

  await page.setViewportSize({ width: 820, height: 1180 });
  await go('/u/korean-01/write');
  await page.locator('textarea').first().fill('나는 아침에 우유를 마셔요.');
  await page.reload();
  await page.waitForSelector('textarea');
  assert.equal(await page.locator('textarea').first().inputValue(), '나는 아침에 우유를 마셔요.', '쓰기 저장');

  const unit = units.find((u) => u.id === 'korean-01');
  await go('/u/korean-01/quiz');
  const cards = page.locator('section .card');
  for (const [i, q] of unit.quiz.entries()) {
    const card = cards.nth(i);
    if (q.type === 'choice') await card.getByRole('button', { name: q.answer, exact: true }).click();
    else {
      await card.locator('input').fill(q.type === 'short' ? `${q.answers[0]}입니다.` : q.answers[0]);
      await card.getByRole('button', { name: '확인' }).click();
    }
    assert.match(await card.locator('.feedback').textContent(), /^정답!/, q.q);
  }
  assert.match(await page.locator('.score').textContent(), /5 \/ 5/);

  assert.ok((await page.locator('.tabs a.done').allTextContents()).includes('퀴즈'), '퀴즈를 마치면 바로 표시');
  assert.match(await page.locator('[data-stars]').textContent(), /★1/, '별이 바로 늘어남');
  await page.getByRole('button', { name: '처음부터 다시 풀기' }).click();
  assert.match(await page.locator('.score').textContent(), /최고 점수 5/);
  assert.equal(await page.locator('.choice:disabled').count(), 0, '다시 풀기');

  const wrongUnit = units.find((u) => u.id === 'korean-02');
  const typed = wrongUnit.quiz.findIndex((q) => q.type !== 'choice');
  await go('/u/korean-02/quiz');
  const field = page.locator('section .card').nth(typed).locator('input');
  await field.fill(' . ');
  await field.press('Enter');
  assert.ok(await field.isEnabled(), '빈 답은 채점하지 않음');
  await field.fill('틀린 답');
  await field.press('Enter');
  await go('/review');
  assert.equal(await page.locator('#app .card').count(), 1, '오답 노트');
  assert.match(await page.locator('.sub').textContent(), /1개/);
  await page.locator('.card input').fill('또 틀림');
  await page.locator('.card input').press('Enter');
  await page.getByRole('button', { name: '다시 풀기' }).click();
  await page.locator('.card input').fill(wrongUnit.quiz[typed].answers[0]);
  await page.locator('.card input').press('Enter');
  assert.match(await page.locator('.sub').textContent(), /없어요/, '맞히면 오답에서 빠짐');
  await go('/');
  assert.match(await page.locator('.sub').textContent(), /공부한 날 1일 .* 다시 풀 문제 0개/);

  await go('/u/korean-01/dict');
  const dictation = page.locator('section .card').first();
  const write = async (value) => { await dictation.locator('input').fill(value); await dictation.locator('input').press('Enter'); };
  await write('');
  assert.equal(await dictation.locator('.letters').count(), 0, '빈칸이면 정답을 보여 주지 않음');
  const first = [...unit.dict[0]];
  await write(first.slice(1).join(''));
  assert.equal(await dictation.locator('.letters').first().locator('.miss').count(), 1, '한 글자를 빠뜨리면 한 곳만 표시');
  await write(unit.dict[0]);
  assert.match(await dictation.textContent(), /정확해요/);
  await write(first.slice(1).join(''));
  assert.match(await dictation.textContent(), /맞혔어요/, '한 번 맞힌 기록은 남음');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage['kids-bilingual-workbook']).units['korean-01'].dict[0]), true);

  await go('/u/korean-12/read');
  await page.getByLabel('읽기 빠르기').selectOption('0.65');
  await page.reload();
  await page.waitForSelector('#app h1');
  assert.equal(await page.getByLabel('읽기 빠르기').inputValue(), '0.65', '읽기 빠르기 저장');
  await page.evaluate(() => { sessionStorage.hold = '1'; });
  await page.getByRole('button', { name: '모두 듣기' }).click();
  assert.equal(await page.locator('.sentence.on').count(), 1, '읽는 문장 표시');
  await page.locator('.sentence').nth(2).click();
  assert.equal(await page.locator('.sentence.on').count(), 0, '다른 문장을 누르면 이전 표시가 사라짐');
  assert.equal(await page.evaluate(() => window.held.length), 1, '겹쳐 읽지 않음');
  await page.evaluate(() => { speechSynthesis.cancel(); delete sessionStorage.hold; });
  await page.getByRole('button', { name: '낱말 나누기' }).click();
  await page.locator('.word-pick').first().click();
  const word = (await page.locator('.word-pick').first().textContent()).replace(/[^가-힣]/g, '');
  assert.equal((await page.locator('.syllable b').allTextContents()).join(''), word, '낱말을 글자로 나눔');
  assert.ok((await page.locator('.syllable i').count()) >= word.length * 2, '첫소리와 모음 표시');

  const decimal = units.flatMap((u) => u.text.map((t) => [u.id, t])).find(([, t]) => /\d\.\d/.test(t));
  await go(`/u/${decimal[0]}/read`);
  const shown = await page.locator('.sentence').allTextContents();
  assert.ok(!shown.some((t) => /\d\.$/.test(t) && !decimal[1].includes(`${t} `) && !decimal[1].endsWith(t)), `소수점에서 끊김: ${shown.join(' / ')}`);

  const point = units.flatMap((u) => u.quiz.map((q, i) => ({ u, q, i }))).find(({ q }) => q.answers?.every((a) => /\d\.\d/.test(a)));
  await go(`/u/${point.u.id}/quiz`);
  const pointCard = page.locator('section .card').nth(point.i);
  await pointCard.locator('input').fill(point.q.answers[0].replace('.', ''));
  await pointCard.locator('input').press('Enter');
  assert.match(await pointCard.locator('.feedback').textContent(), /^아쉬워요/, '소수점을 빼면 오답');

  await go('/u/math-14/quiz');
  await page.evaluate(() => { window.said.length = 0; });
  const spoken = units.find((u) => u.id === 'math-14').quiz.findIndex((q) => /\d\/\d/.test(q.q));
  await page.getByRole('button', { name: '문제 듣기' }).nth(spoken).click();
  await page.waitForFunction(() => window.said.length > 0);
  assert.match(await page.evaluate(() => window.said[0][1]), /분의/, '분수를 우리말로 읽음');
  const heard = async (hash, part) => {
    await go(hash);
    await page.evaluate(() => { window.said.length = 0; });
    await page.locator('.sentence', { hasText: part }).first().click();
    await page.waitForFunction(() => window.said.length > 0);
    return (await page.evaluate(() => window.said.map(([, text]) => text).join(' '))).replace(/\s+/g, ' ');
  };
  assert.match(await heard('/u/math-29/read', '□+8=23'), /네모 더하기 8 는 23/, '□를 네모로 읽음');
  assert.match(await heard('/u/math-29/read', '20-□=14'), /20 빼기 네모/, '□ 앞의 빼기를 읽음');
  assert.match(await heard('/u/math-20/read', '17÷5=3…2'), /3 나머지 2/, '나머지를 읽음');
  assert.doesNotMatch(await heard('/u/math-30/read', '■■■'), /■|네모/, '그래프의 그림은 읽지 않음');
  await go('/u/math-14/quiz');
  await page.evaluate(() => { sessionStorage.mute = '1'; });
  await page.getByRole('button', { name: '문제 듣기' }).first().click();
  assert.match(await page.locator('#notice').textContent(), /한국어 음성/, '음성이 없으면 알림');
  await page.evaluate(() => { delete sessionStorage.mute; });

  const same = loadHangul().find((l) => l.words.some(([a]) => l.words.some(([b]) => a !== b && soundKey(a) === soundKey(b))));
  if (same) {
    await go(`/hangul/${same.id}`);
    for (let i = 0; i < 20; i++) {
      await page.reload();
      await page.waitForSelector('.choice');
      const options = await page.locator('.choice').allTextContents();
      assert.equal(new Set(options.map(soundKey)).size, options.length, `소리가 같은 보기: ${options}`);
    }
  }

  const tablet = await browser.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, colorScheme: 'dark' });
  const touch = await tablet.newPage();
  touch.on('pageerror', (e) => problems.push(e.message));
  await open(touch, '/hangul/h02');
  await touch.waitForSelector('.pad');
  await touch.evaluate(() => document.fonts.ready);
  const canvas = touch.locator('.pad').first();
  await canvas.scrollIntoViewIfNeeded();
  const ink = () => canvas.evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 60) n++; return n; });
  const box = await canvas.boundingBox();
  const cdp = await tablet.newCDPSession(touch);
  const finger = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x: box.x + x, y: box.y + y, id })) });
  assert.equal(await ink(), 0);
  await finger('touchStart', [[20, 20, 1]]);
  await finger('touchEnd', []);
  const dot = await ink();
  assert.ok(dot > 20, '점을 찍을 수 있음');
  await finger('touchStart', [[20, 50, 1]]);
  await finger('touchMove', [[60, 50, 1]]);
  const line = await ink();
  await finger('touchStart', [[60, 50, 1], [300, 80, 2]]);
  await finger('touchMove', [[60, 50, 1], [340, 80, 2]]);
  await finger('touchEnd', []);
  assert.ok(line > dot && (await ink()) < line * 1.2, '두 번째 손가락은 선을 긋지 않음');
  await touch.getByRole('button', { name: '한 획 지우기' }).first().click();
  assert.equal(await ink(), dot, '한 획 지우기');
  await touch.getByRole('button', { name: '모두 지우기' }).first().click();
  assert.equal(await ink(), 0, '모두 지우기');

  await open(touch, '/u/math-01/read');
  await touch.waitForSelector('.goal');
  const contrast = await touch.locator('.goal').evaluate((el) => {
    const lum = (c) => c.match(/\d+/g).slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
    const [a, b] = [lum(getComputedStyle(el).color), lum(getComputedStyle(el).backgroundColor)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  });
  assert.ok(contrast >= 4.5, `어두운 화면 학습 목표 대비 ${contrast.toFixed(1)}`);

  await go('/u/korean-01/write');
  const second = await context.newPage();
  await open(second, '/u/science-01/read');
  await second.getByRole('button', { name: '소리 내어 읽었어요' }).click();
  await page.waitForFunction(() => document.querySelector('textarea'));
  await page.locator('textarea').first().fill('다른 탭의 기록도 지키기');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage['kids-bilingual-workbook']).units['science-01'].reads), 1, '두 탭의 기록이 서로 지워지지 않음');
  await second.close();

  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await page.locator('textarea').first().fill('저장 공간이 없을 때');
  assert.match(await page.locator('#notice').textContent(), /저장하지 못했어요/, '저장 실패 알림');
  await page.reload();

  await go('/parent');
  const links = await page.locator('a[href^="pdf/"]').evaluateAll((list) => list.map((a) => a.getAttribute('href')));
  for (const week of new Set(units.map((u) => u.week))) {
    for (const kind of ['workbook', 'answers']) assert.ok(links.includes(`pdf/week-${String(week).padStart(2, '0')}-${kind}.pdf`), `${week}주 ${kind} PDF 링크`);
  }
  const pdf = path.join(ROOT, 'dist/pdf');
  if (fs.existsSync(pdf)) assert.deepEqual(fs.readdirSync(pdf).filter((f) => f.endsWith('.pdf') && !links.includes(`pdf/${f}`)), [], '만든 PDF는 모두 보호자 화면에 있음');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '내보내기' }).click()]);
  const saved = await download.path();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: '기록 지우기' }).click();
  await page.waitForFunction(() => Object.keys(JSON.parse(localStorage['kids-bilingual-workbook']).units).length === 0);
  await page.waitForSelector('input[type=file]');
  await page.locator('input[type=file]').setInputFiles({ name: 'study-record.json', mimeType: 'application/json', buffer: fs.readFileSync(saved) });
  await page.waitForFunction(() => JSON.parse(localStorage['kids-bilingual-workbook']).units['korean-01']?.best === 5);

  await go('/u/korean-02/kanji');
  await page.waitForSelector('.strokes .ink');
  assert.ok((await page.locator('.strokes .ink').count()) > 0, '한자 획순');

  const fresh = await browser.newContext({ serviceWorkers: 'block' });
  const visit = await fresh.newPage();
  const network = await fresh.newCDPSession(visit);
  await network.send('Network.enable');
  const received = new Map();
  network.on('Network.responseReceived', (e) => received.set(e.requestId, [e.response.url, 0]));
  network.on('Network.loadingFinished', (e) => { if (received.has(e.requestId)) received.get(e.requestId)[1] = e.encodedDataLength; });
  await open(visit, '/');
  await visit.waitForLoadState('networkidle');
  const names = [...received.values()].map(([url]) => url);
  const total = [...received.values()].reduce((n, [, size]) => n + size, 0) / 1024;
  assert.ok(total < 220, `첫 화면이 ${Math.round(total)}KB를 받음 (한도 220KB)`);
  assert.ok(!names.some((n) => /units-|strokes-|gowun-all/.test(n)), `첫 화면에 필요 없는 파일: ${names}`);
  await open(visit, '/u/korean-01/write');
  await visit.waitForLoadState('networkidle');
  assert.ok(![...received.values()].some(([url]) => url.includes('gowun-all')), '교재 글자는 추린 글꼴에 모두 있음');
  await Promise.all([visit.waitForResponse((r) => r.url().includes('gowun-all')), visit.locator('textarea').first().fill('뷁')]);
  await fresh.close();

  const traveller = await browser.newContext();
  const offline = await traveller.newPage();
  offline.on('pageerror', (e) => problems.push(e.message));
  await open(offline, '/');
  await offline.evaluate(() => navigator.serviceWorker.ready);
  await offline.waitForFunction(() => navigator.serviceWorker.controller);
  await traveller.setOffline(true);
  await offline.reload();
  await offline.waitForSelector('.hero');
  const last = Math.max(...units.map((u) => u.week));
  for (const s of ['korean', 'english', 'math', 'science', 'social', 'history']) await open(offline, `/u/${s}-${last}/kanji`);
  assert.ok((await offline.locator('.strokes .ink').count()) > 0, '인터넷 없이 획순 보기');
  assert.ok(await offline.evaluate(() => document.fonts.load("20px 'Klee One'", '漢字').then((f) => f.every((x) => x.status === 'loaded'))), '인터넷 없이 글꼴 보기');
  await traveller.close();

  if (process.env.SHOTS) {
    for (const [name, hash] of [['home', '/'], ['read', '/u/korean-12/read'], ['kanji', '/u/math-13/kanji'], ['hangul', '/hangul/h02']]) {
      await go(hash);
      await page.waitForTimeout(3500);
      await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
    }
  }
  assert.deepEqual(problems, []);
  console.log(`웹 검사 통과: 단원 ${units.length}개 × 3개 화면 폭, 저장·퀴즈·오답·받아쓰기·읽어 주기·터치 필기·획순·첫 화면 용량·오프라인`);
} finally {
  await browser.close();
  await server.close();
}
