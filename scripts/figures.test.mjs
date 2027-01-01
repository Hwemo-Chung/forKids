import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { ROOT, parseUnits, validate } from './lib.mjs';
import { drawSvg, figureSvg, parseFigure, svgUrl, validateFigure } from '../web/src/figures.js';
import { isCorrect } from '../web/src/text.js';
import { answerKey, unitSheets } from '../print/templates.mjs';

const source = `## 1 | 그림과 순서 | さんすう
goal: 그림을 읽고 차례대로 설명해요.
text:
우리 반이 학교에 오는 방법을 살펴봐요.
fig: band | 버스 40, 걷기 35, 자전거 25 | 버스가 40%, 걷기가 35%, 자전거가 25%예요.
ja:
学校《がっこう》へ 行《い》きます。
term: 버스 | バス | 자동차의 한 종류
term: 걷기 | あるき | 걸어가는 일
term: 자전거 | じてんしゃ | 두 바퀴 탈것
term: 학교 | がっこう | 배우는 곳
read: 무엇을 타고 가나요? | 버스를 타고 가요. | 그림을 보고 답해요.
read: 어디로 가나요? | 학교로 가요. | 지문에 나와 있어요.
read: 무엇을 살펴보나요? | 오는 방법을 살펴봐요. | 첫 문장을 읽어요.
write: 그림을 보고 써 보세요. | 버스를 타고 학교에 가요.
write: 한 문장을 더 써 보세요. | 걸어서 학교에 가요.
dict: 버스를 타고 학교에 가요.
dict: 자전거를 타고 집에 와요.
choice: 2+3은 얼마인가요? | 5 | 4 | 6 | 7 | 2에 3을 더해요.
fig: pie | 사과 50, 배 30, 귤 20 | 사과 50%, 배 30%, 귤 20%예요.
short: 가장 많은 것은 무엇인가요? | 사과 | 가장 큰 조각이에요.
blank: 2+___=5 | 3 | 2에 3을 더해요.
order: 실험 차례대로 놓으세요. | 물을 붓는다 > 소금을 넣는다 > 젓는다 > 녹는지 본다 | 차례대로 해요.
draw: 선대칭이 되도록 나머지 반을 그리세요. | grid 10x8 | 주어진: 5,0 2,0 2,4 5,6 | 정답: 5,0 8,0 8,4 5,6 | 모눈에서 대칭인 도형을 그려요. | 축의 양쪽 모양이 같아요.
`;

const [unit] = parseUnits(source, 'math', 'fixture.md');
assert.deepEqual(validate([unit]), [], '새 문항과 그림 형식이 검사에 통과');
assert.equal(unit.figures.length, 1, '지문 아래 그림');
assert.equal(unit.quiz[1].figure.type, 'pie', '문항 바로 앞의 그림');
assert.deepEqual(unit.quiz.map((q) => q.type), ['choice', 'short', 'blank', 'order', 'draw'], '문항 차례 유지');
assert.deepEqual(unit.quiz[3].answer, ['물을 붓는다', '소금을 넣는다', '젓는다', '녹는지 본다']);
assert.equal(unit.quiz[4].grid.columns, 10);
assert.equal(unit.quiz[4].grid.rows, 8);
assert.ok(isCorrect(unit.quiz[3], ['물을 붓는다', '소금을 넣는다', '젓는다', '녹는지 본다']));
assert.ok(!isCorrect(unit.quiz[3], ['소금을 넣는다', '물을 붓는다', '젓는다', '녹는지 본다']));
const draw = unit.quiz[4];
assert.ok(isCorrect(draw, [[5, 6], [8, 4], [8, 0], [6, 0], [5, 0]]), '시작점·방향이 달라도 맞고 변 위 점은 무시');
assert.ok(!isCorrect(draw, [[5, 0], [8, 0], [8, 4], [4, 6]]), '모양이 다른 도형은 틀림');

const extraFigures = [
  parseFigure(['bar', '월요일 2, 화요일 5', '요일별로 읽은 책 수를 나타낸 막대그래프예요.']),
  parseFigure(['line', '1주 2, 2주 4, 3주 3', '주마다 자란 길이를 나타낸 꺾은선그래프예요.']),
  parseFigure(['dot', '1, 2, 2, 4, 4, 4', '점수 여섯 개를 점으로 나타낸 점도표예요.']),
  parseFigure(['grid 10x8', '0,0 4,0 4,3; 6,0 9,0 9,3', 'labels: A=0,0; B=4,0', 'axis: 5,0>5,8', '두 도형과 대칭축을 그린 모눈 그림이에요.']),
  parseFigure(['ruler', '63mm', '연필의 길이를 자로 재요.']),
  parseFigure(['protractor', '65°', '한 각을 재는 각도기예요.']),
  parseFigure(['svg', '<svg viewBox="0 0 100 60"><line x1="0" y1="0" x2="100" y2="60" stroke="#123456"/><text x="5" y="15" font-size="10">삼각형</text></svg>', '한 선과 삼각형이라는 글자가 있는 그림이에요.']),
  parseFigure(['svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="2"/></svg>', '가운데 점을 그린 그림이에요.']),
];
assert.deepEqual(extraFigures.flatMap(validateFigure), [], '모든 그림 종류와 설명을 검사');
for (const figure of extraFigures) assert.match(figureSvg(figure), /^<svg /, `${figure.type} SVG 렌더링`);
assert.match(figureSvg(extraFigures[4]), /width="116mm"/, '자 눈금이 PDF의 mm 길이에 맞음');
assert.equal(parseFigure(['ruler', '6.3cm', '연필 길이']).mm, 63, 'cm를 mm 눈금으로 바꿈');
assert.match(drawSvg(draw, { reveal: true }), /#15803d/, '정답 도형 렌더링');
const workbook = unitSheets(unit, {});
const key = answerKey(unit);
assert.ok(workbook.includes(`src="${svgUrl(figureSvg(unit.figures[0]))}"`) && key.includes(`src="${svgUrl(figureSvg(unit.figures[0]))}"`), '지문 그림을 학습지와 정답지에 같은 SVG로 인쇄');
assert.ok(workbook.includes(`src="${svgUrl(drawSvg(draw))}"`) && key.includes(`src="${svgUrl(drawSvg(draw, { reveal: true }))}"`), '그리기 모눈과 정답 도형을 모두 인쇄');

const invalid = (line) => {
  const bad = parseUnits(source.replace('fig: band | 버스 40, 걷기 35, 자전거 25 | 버스가 40%, 걷기가 35%, 자전거가 25%예요.', line), 'math', 'fixture.md')[0];
  return validate([bad]).join('\n');
};
assert.match(invalid('fig: band | 버스 40, 걷기 35, 자전거 20 | 합이 95예요.'), /100/);
assert.match(invalid('fig: pie | 사과 50, 배 25 | 합이 75예요.'), /100/);
assert.match(invalid('fig: grid 10x8 | 0,0 11,0 11,3 | 모눈 밖 점'), /모눈/);
assert.match(invalid('fig: svg | <svg viewBox="0 0 10 10"><script>alert(1)</script></svg> | 잘못된 SVG'), /SVG/);
assert.ok(validateFigure(parseFigure(['grid 10x8', '0,0 4,0 4,3', 'color: red', '설명입니다.'])).some((message) => message.includes('모눈 설정')));
assert.ok(validateFigure(parseFigure(['bar', 'Mon 2, Tue 3', 'English only'])).some((message) => message.includes('한국어 설명')));
for (const bad of [
  '<svg viewBox="0 0 10 10"><line onload="alert(1)"/></svg>',
  '<svg viewBox="0 0 10 10"><a href="https://example.com">연결</a></svg>',
  '<svg viewBox="0 0 10 10"><rect style="fill:url(https://example.com/x)"/></svg>',
  '<svg viewBox="0 0 10 10"><path fill="url(#outside)" d="M0 0 L1 1"/></svg>',
  '<svg viewBox="0 0 10 10"><rect width="-1" height="2"/></svg>',
]) assert.ok(validateFigure(parseFigure(['svg', bad, '안전하지 않은 SVG 시험'])).some((message) => message.includes('SVG')), `금지된 SVG를 거부: ${bad}`);

const temp = path.join(ROOT, '.guard', `figures-${process.pid}.html`);
const css = ['@fontsource/gowun-dodum/index.css', '@fontsource/klee-one/400.css'].map((file) => path.join(ROOT, 'node_modules', file))
  .concat(path.join(ROOT, 'print/print.css')).map((file) => `<link rel="stylesheet" href="${pathToFileURL(file)}">`).join('');
const figureSheets = extraFigures.map((figure, i) => `<section class="sheet" data-id="figure-${figure.type}-${i}" style="--c:#1d4ed8;--soft:#eaf1ff"><div class="head"><b>${figure.type} 그림 시험</b></div><figure class="lesson-figure ${figure.type}"><img src="${svgUrl(figureSvg(figure))}" alt="${figure.alt}"></figure><div class="foot">${figure.alt}</div></section>`).join('');
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8">${css}</head><body>${workbook}${figureSheets}<div class="flow">${key}</div></body></html>`;
const browser = await chromium.launch();
try {
  fs.writeFileSync(temp, html);
  const page = await browser.newPage();
  await page.emulateMedia({ media: 'print' });
  await page.goto(pathToFileURL(temp).href, { waitUntil: 'load' });
  await page.evaluate(() => Promise.all([...document.fonts].map((font) => font.load())).then(() => document.fonts.ready));
  const overflow = await page.$$eval('.sheet', (sheets) => sheets.filter((sheet) => sheet.scrollHeight > sheet.clientHeight + 1 || sheet.scrollWidth > sheet.clientWidth + 1).map((sheet) => sheet.dataset.id));
  assert.deepEqual(overflow, [], `그림 시험 PDF A4 넘침: ${overflow.join(', ')}`);
  const rulerWidth = await page.locator('.ruler img').evaluate((image) => image.getBoundingClientRect().width);
  assert.ok(Math.abs(rulerWidth - 116 * 96 / 25.4) < 1, `PDF 자 1mm 눈금 크기 유지: ${rulerWidth}px`);
  assert.ok((await page.pdf({ preferCSSPageSize: true, printBackground: true })).length > 10000, '그림 학습지와 정답 PDF 생성');
} finally {
  await browser.close();
  fs.rmSync(temp, { force: true });
}

console.log('그림·순서·그리기 단위 검사와 A4 PDF 통과');
