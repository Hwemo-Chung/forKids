import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { ROOT, SUBJECTS, loadUnits, loadHangul, loadKana, loadKanji, loadWords, loadSpelling, loadStrokes, strokesOf } from '../scripts/lib.mjs';
import { books } from '../web/src/books.js';
import { unitSheets, answerKey, cover, hangulSheet, kanaBook, kanjiSheets, wordSheets, wordAnswerKey, spellingSheet, spellingAnswerKey } from './templates.mjs';

const only = process.argv[2];
const units = loadUnits();
const strokes = loadStrokes(units);
const out = path.join(ROOT, 'web/public/pdf');
fs.mkdirSync(out, { recursive: true });
const css = ['@fontsource/gowun-dodum/index.css', '@fontsource/klee-one/400.css'].map((f) => path.join(ROOT, 'node_modules', f))
  .concat(path.join(ROOT, 'print/print.css')).map((f) => `<link rel="stylesheet" href="${pathToFileURL(f)}">`).join('');

const pages = books(SUBJECTS, units).flatMap((b) => [
  [`${b.file}-workbook`, cover(`${b.title} 학습지`, b.subtitle, b.color) + b.units.map((u) => unitSheets(u, strokes)).join('')],
  [`${b.file}-answers`, `<div class="flow"><h1>${b.grade}학년 ${b.label} 정답과 해설 (보호자용)</h1>${b.units.map(answerKey).join('')}</div>`],
]);
pages.push(['hangul-workbook', cover('한글 기초 다지기', '10단계', '#155e75') + loadHangul().map((l, i) => hangulSheet(l, i)).join('')]);
const kana = loadKana();
const kanaStrokes = strokesOf(new Set(kana.flatMap((l) => l.letters)));
pages.push(['kana-workbook', cover('가나 기초 다지기', `${kana.length}단계`, '#155e75') + kana.map((l, i) => hangulSheet(l, i, kanaBook(kanaStrokes))).join('')]);
for (const { grade, steps } of loadKanji()) {
  const drawn = strokesOf(steps.flatMap((s) => s.kanji.map((k) => k.c)));
  pages.push([`kanji-g${grade}-workbook`, cover(`${grade}학년 한자`, `${steps.flatMap((s) => s.kanji).length}자 ${steps.length}단계`, '#7c2d12') + steps.map((s) => kanjiSheets(s, grade, drawn)).join('')]);
}
for (const { grade, steps } of loadWords()) {
  const count = steps.flatMap((s) => s.words).length;
  pages.push([`words-g${grade}-workbook`, cover(`${grade}학년 낱말 다지기`, `${count}개 ${steps.length}단계`, '#0f766e') + steps.map((s) => wordSheets(s, grade)).join('')]);
  pages.push([`words-g${grade}-answers`, `<div class="flow"><h1>${grade}학년 낱말 다지기 정답 (보호자용)</h1>${steps.map((s) => wordAnswerKey(s, grade)).join('')}</div>`]);
}
for (const { grade, steps } of loadSpelling()) {
  pages.push([`spelling-g${grade}-workbook`, cover(`${grade}학년 맞춤법 다지기`, `${steps.length}단계`, '#6d28d9') + steps.map((s) => spellingSheet(s, grade)).join('')]);
  pages.push([`spelling-g${grade}-answers`, `<div class="flow"><h1>${grade}학년 맞춤법 다지기 정답과 해설 (보호자용)</h1>${steps.map((s) => spellingAnswerKey(s, grade)).join('')}</div>`]);
}

const LANES = 4;
const queue = pages.filter(([name]) => !only || name.startsWith(only));
const overflows = new Set();
const blanks = new Set();
const browser = await chromium.launch();
async function lane(n) {
  const page = await browser.newPage();
  await page.emulateMedia({ media: 'print' });
  const tmp = path.join(out, `_book-${process.pid}-${n}.html`);
  try {
    for (let book = queue.shift(); book; book = queue.shift()) {
      const [name, body] = book;
      fs.writeFileSync(tmp, `<!doctype html><html lang="ko"><head><meta charset="utf-8">${css}</head><body>${body}</body></html>`);
      await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
      await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())).then(() => document.fonts.ready));
      const bad = await page.$$eval('.sheet', (els) => els.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)
        .map((e) => `${e.dataset.id} (+${e.scrollHeight - e.clientHeight}px)`));
      bad.forEach((b) => overflows.add(b));
      const blank = await page.$$eval('img', (els) => els.filter((e) => !e.naturalWidth || !e.getBoundingClientRect().width || !e.getBoundingClientRect().height)
        .map((e) => `${e.closest('[data-id]')?.dataset.id ?? 'answers'} (${e.alt})`));
      blank.forEach((b) => blanks.add(`${name}: ${b}`));
      await page.pdf({ path: path.join(out, `${name}.pdf`), preferCSSPageSize: true, printBackground: true });
      console.log(name);
    }
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
try {
  await Promise.all(Array.from({ length: LANES }, (_, n) => lane(n)));
} finally {
  await browser.close();
}
if (overflows.size) console.error(`A4를 넘친 쪽 ${overflows.size}개:\n${[...overflows].join('\n')}`);
if (blanks.size) console.error(`보이지 않는 그림 ${blanks.size}개:\n${[...blanks].join('\n')}`);
if (overflows.size || blanks.size) process.exit(1);
