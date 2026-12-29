import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright';
import { ROOT, loadUnits } from './lib.mjs';

const server = await preview({ configFile: false, root: `${ROOT}/web`, build: { outDir: '../dist' }, preview: { port: 4317, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 820, height: 1180 } });
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(e.message));
page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
const base = 'http://localhost:4317/';
const go = async (hash) => { await page.goto(`${base}#${hash}`); await page.waitForSelector('#app h1'); };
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
      await card.locator('input').fill(q.answers[0]);
      await card.getByRole('button', { name: '확인' }).click();
    }
    assert.match(await card.locator('.feedback').textContent(), /^정답!/, q.q);
  }
  assert.match(await page.locator('.score').textContent(), /5 \/ 5/);

  await go('/u/korean-02/quiz');
  await page.locator('section .card input').first().fill('틀린 답');
  await page.locator('section .card input').first().press('Enter');
  await go('/review');
  assert.equal(await page.locator('#app .card').count(), 1, '오답 노트');

  await go('/u/korean-01/dict');
  await page.locator('input').first().fill(unit.dict[0]);
  await page.getByRole('button', { name: '확인' }).first().click();
  assert.match(await page.locator('.diff').first().textContent(), /정확해요/);

  await go('/u/korean-02/kanji');
  await page.waitForSelector('.strokes .ink');
  assert.ok((await page.locator('.strokes .ink').count()) > 0, '한자 획순');

  if (process.env.SHOTS) {
    for (const [name, hash] of [['home', '/'], ['read', '/u/korean-12/read'], ['kanji', '/u/math-13/kanji'], ['hangul', '/hangul/h02']]) {
      await go(hash);
      await page.waitForTimeout(3500);
      await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
    }
  }
  assert.deepEqual(problems, []);
  console.log(`웹 검사 통과: 단원 ${units.length}개 × 3개 화면 폭, 저장·퀴즈·오답·받아쓰기·획순`);
} finally {
  await browser.close();
  await server.close();
}
