import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const server = await createServer({ configFile: false, root: path.join(ROOT, 'web'), server: { port: 4317, strictPort: true }, logLevel: 'error' });
let browser;
const errors = [];
try {
  browser = await chromium.launch();
  await server.listen();
  for (const width of [375, 820, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width === 375 });
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    await page.goto('http://localhost:4317/test/figures.html');
    await page.waitForSelector('.unit-figures img');
    assert.equal(await page.locator('.unit-figures img').getAttribute('alt'), '우리 반이 학교에 오는 방법을 나타낸 막대그래프예요.');
    await page.evaluate(() => window.showUnit('quiz'));
    await page.waitForSelector('.draw-editor');
    assert.equal(await page.locator('.lesson-figure img').last().getAttribute('alt'), '사과 50%, 배 30%, 귤 20%를 나타낸 원그래프예요.');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${width}px 화면에서 가로 넘침`);

    if (width === 375) {
      const order = page.locator('#app .card').nth(3);
      const item = order.getByRole('button', { name: '항목을 순서로 놓기: 물을 붓는다' });
      await item.tap();
      assert.equal(await order.locator('.order-selected li').count(), 1, '터치로 순서에 놓음');
      await item.tap();
      assert.equal(await order.locator('.order-selected li').count(), 0, '터치로 선택을 고침');
      const draw = page.locator('#app .card').nth(4);
      await draw.getByRole('button', { name: '점 5, 0' }).tap();
      assert.equal(await draw.locator('.draw-point[aria-pressed="true"]').count(), 1, '터치로 꼭짓점을 선택');
      await draw.getByRole('button', { name: '한 점 되돌리기' }).tap();
      assert.equal(await draw.locator('.draw-point[aria-pressed="true"]').count(), 0, '터치로 꼭짓점을 되돌림');
    }

    if (width === 820) {
      const cards = page.locator('#app .card');
      const choice = cards.nth(0);
      await choice.getByRole('button', { name: '5', exact: true }).click();
      await cards.nth(1).locator('input').fill('사과');
      await cards.nth(1).locator('input').press('Enter');
      await cards.nth(2).locator('input').fill('3');
      await cards.nth(2).locator('input').press('Enter');

      const order = cards.nth(3);
      const first = order.getByRole('button', { name: '항목을 순서로 놓기: 물을 붓는다' });
      await first.press('Enter');
      await order.getByRole('button', { name: '1번에서 빼기: 물을 붓는다' }).press('Enter');
      assert.equal(await order.locator('.order-selected li').count(), 0, '키보드로 순서를 고침');
      const answer = await page.evaluate(() => window.fixture.unit.quiz[3].answer);
      for (const item of answer) await order.getByRole('button', { name: `항목을 순서로 놓기: ${item}` }).press('Enter');
      await order.getByRole('button', { name: '정답 확인' }).press('Enter');
      assert.match(await order.locator('.feedback').textContent(), /^정답!/);

      const draw = cards.nth(4);
      await draw.getByRole('button', { name: '점 5, 0' }).focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Enter');
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
      for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('Enter');
      for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
      for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Enter');
      await draw.getByRole('button', { name: '도형 닫기' }).click();
      await draw.getByRole('button', { name: '정답 확인' }).click();
      assert.match(await draw.locator('.feedback').textContent(), /^정답!/, '모서리 위 여분 점을 포함한 도형 채점');

      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kids-bilingual-workbook')));
      assert.equal(saved.units['math-01'].best, 5, '새 문항을 포함해 최고 점수 저장');
      assert.equal(await page.evaluate(() => window.fixture.stars()), 1, '새 문항으로 별 계산');
      assert.ok(saved.days.length, '오늘 학습 기록');

      await page.evaluate(() => window.showUnit('quiz'));
      await page.waitForSelector('.draw-editor');
      const wrongDraw = page.locator('#app .card').nth(4);
      for (const [x, y] of [[5, 0], [8, 0], [8, 4], [5, 5]]) await wrongDraw.getByRole('button', { name: `점 ${x}, ${y}` }).click();
      await wrongDraw.getByRole('button', { name: '도형 닫기' }).click();
      await wrongDraw.getByRole('button', { name: '정답 확인' }).click();
      assert.match(await wrongDraw.locator('.feedback').textContent(), /^아쉬워요/);
      assert.ok(await page.evaluate(() => Object.hasOwn(JSON.parse(localStorage.getItem('kids-bilingual-workbook')).wrong, 'math-01:4')), '그리기 오답 저장');
      await page.evaluate(() => window.fixture.replace(JSON.parse(JSON.stringify(window.fixture.state()))));
      await page.evaluate(() => window.showReview());
      await page.waitForSelector('.draw-editor');
      const reviewDraw = page.locator('.draw-editor');
      for (const [x, y] of [[5, 0], [8, 0], [8, 4], [5, 6]]) await reviewDraw.getByRole('button', { name: `점 ${x}, ${y}` }).click();
      await reviewDraw.getByRole('button', { name: '도형 닫기' }).click();
      await reviewDraw.getByRole('button', { name: '정답 확인' }).click();
      assert.ok(!await page.evaluate(() => Object.hasOwn(JSON.parse(localStorage.getItem('kids-bilingual-workbook')).wrong, 'math-01:4')), '오답 노트에서 맞히면 제거');
    }
    await context.close();
  }
  assert.deepEqual(errors, []);
  console.log('브라우저 검사 통과: 그림 설명, 세 화면 폭, 순서·그리기 터치/키보드, 저장·별·오답·가져오기');
} finally {
  await browser?.close();
  await server.close();
}
