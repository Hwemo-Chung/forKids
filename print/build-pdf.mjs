import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { ROOT, SUBJECTS, loadUnits, loadHangul, loadStrokes } from '../scripts/lib.mjs';
import { books } from '../web/src/books.js';
import { unitSheets, answerKey, cover, hangulSheet } from './templates.mjs';

const only = process.argv[2];
const units = loadUnits();
const strokes = loadStrokes(units);
const out = path.join(ROOT, 'web/public/pdf');
fs.mkdirSync(out, { recursive: true });
const css = ['@fontsource/gowun-dodum/index.css', '@fontsource/klee-one/400.css'].map((f) => path.join(ROOT, 'node_modules', f))
  .concat(path.join(ROOT, 'print/print.css')).map((f) => `<link rel="stylesheet" href="${pathToFileURL(f)}">`).join('');

const pages = books(SUBJECTS, units).flatMap((b) => [
  [`${b.file}-workbook`, cover(`${b.title} 학습지`, b.subtitle, b.color) + b.units.map((u) => unitSheets(u, strokes)).join('')],
  [`${b.file}-answers`, `<div class="flow"><h1>${b.label} 정답과 해설 (보호자용)</h1>${b.units.map(answerKey).join('')}</div>`],
]);
pages.push(['hangul-workbook', cover('한글 기초 다지기', '10단계', '#155e75') + loadHangul().map((l, i) => hangulSheet(l, i)).join('')]);

const browser = await chromium.launch();
const page = await browser.newPage();
const tmp = path.join(out, `_book-${process.pid}.html`);
const overflows = new Set();
try {
  for (const [name, body] of pages) {
    if (only && !name.startsWith(only)) continue;
    fs.writeFileSync(tmp, `<!doctype html><html lang="ko"><head><meta charset="utf-8">${css}</head><body>${body}</body></html>`);
    await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
    await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())).then(() => document.fonts.ready));
    await page.emulateMedia({ media: 'print' });
    const bad = await page.$$eval('.sheet', (els) => els.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)
      .map((e) => `${e.dataset.id} (+${e.scrollHeight - e.clientHeight}px)`));
    bad.forEach((b) => overflows.add(b));
    await page.pdf({ path: path.join(out, `${name}.pdf`), preferCSSPageSize: true, printBackground: true });
    console.log(name);
  }
} finally {
  await browser.close();
  fs.rmSync(tmp, { force: true });
}
if (overflows.size) {
  console.error(`A4를 넘친 쪽 ${overflows.size}개:\n${[...overflows].join('\n')}`);
  process.exit(1);
}
