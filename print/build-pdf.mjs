import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { ROOT, SUBJECTS, loadUnits } from '../scripts/lib.mjs';
import { unitSheets, answerKey, cover, hangulSheet } from './templates.mjs';
import { jamoParts } from '../web/src/strokes.js';

const only = process.argv[2];
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/data/content.json'), 'utf8'));
const units = loadUnits();
const out = path.join(ROOT, 'web/public/pdf');
fs.mkdirSync(out, { recursive: true });
const css = ['@fontsource/gowun-dodum/index.css', '@fontsource/klee-one/400.css'].map((f) => path.join(ROOT, 'node_modules', f))
  .concat(path.join(ROOT, 'print/print.css')).map((f) => `<link rel="stylesheet" href="${pathToFileURL(f)}">`).join('');

function jamo(c) {
  const parts = jamoParts(c);
  return `<svg viewBox="0 0 109 109">${parts.map((p) => `<path d="${p.d}"${p.transform ? ` transform="${p.transform}"` : ''}/>`).join('')}<text x="4" y="14">${c} ${parts.length}획</text></svg>`;
}

const books = [];
for (const s of SUBJECTS) {
  const list = units.filter((u) => u.subject === s.id);
  books.push([`${s.id}-workbook`, cover(`${s.ko} 학습지`, '1학기 16주', s.color) + list.map((u) => unitSheets(u, data.strokes)).join('')]);
  books.push([`${s.id}-answers`, `<div class="flow"><h1>${s.ko} 정답과 해설 (보호자용)</h1>${list.map(answerKey).join('')}</div>`]);
}
for (let week = 1; week <= 16; week++) {
  const list = units.filter((u) => u.week === week);
  const n = String(week).padStart(2, '0');
  books.push([`week-${n}-workbook`, cover(`${week}주 학습지`, '여섯 과목', '#c2410c') + list.map((u) => unitSheets(u, data.strokes)).join('')]);
  books.push([`week-${n}-answers`, `<div class="flow"><h1>${week}주 정답과 해설 (보호자용)</h1>${list.map(answerKey).join('')}</div>`]);
}
books.push(['hangul-workbook', cover('한글 기초 다지기', '10단계', '#155e75') + data.hangul.map((l, i) => hangulSheet(l, i, jamo)).join('')]);

const browser = await chromium.launch();
const page = await browser.newPage();
const tmp = path.join(out, '_book.html');
const overflows = new Set();
try {
  for (const [name, body] of books) {
    if (only && !name.startsWith(only)) continue;
    fs.writeFileSync(tmp, `<!doctype html><html lang="ko"><head><meta charset="utf-8">${css}</head><body>${body}</body></html>`);
    await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
    await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load().catch(() => {}))).then(() => document.fonts.ready));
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
