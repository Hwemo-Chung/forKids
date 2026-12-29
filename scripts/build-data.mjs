import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SUBJECTS, HAN, loadUnits, validate } from './lib.mjs';

const units = loadUnits();
const errors = validate(units);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
const count = SUBJECTS.map((s) => `${s.ko} ${units.filter((u) => u.subject === s.id).length}`).join(', ');
console.log(`검사 통과: ${units.length}단원 (${count})`);
if (process.argv.includes('--check')) process.exit(0);

const kanji = new Set(units.flatMap((u) => [u.titleJa, ...u.ja, ...u.terms.map((t) => t.ja)])
  .join('').replace(/《[^》]*》/g, '').split('').filter((c) => HAN.test(c) && c !== '々'));
const strokes = {};
for (const c of kanji) {
  const file = path.join(ROOT, 'node_modules/@madcat/kanjivg/dist/main', `${c.codePointAt(0).toString(16).padStart(5, '0')}.svg`);
  if (!fs.existsSync(file)) continue;
  strokes[c] = [...fs.readFileSync(file, 'utf8').matchAll(/<path[^>]*?\sd="([^"]+)"/g)].map((m) => m[1]);
}
const hangulDir = path.join(ROOT, 'content/hangul');
const hangul = fs.existsSync(path.join(hangulDir, 'lessons.json'))
  ? JSON.parse(fs.readFileSync(path.join(hangulDir, 'lessons.json'), 'utf8')) : [];
const out = path.join(ROOT, 'web/public/data');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'content.json'), JSON.stringify({ subjects: SUBJECTS, units, strokes, hangul }));

const glossary = units.flatMap((u) => u.terms.map((t) => ({ subject: u.subject, unit: u.id, ...t })));
fs.writeFileSync(path.join(ROOT, 'curriculum/glossary.json'), `${JSON.stringify(glossary, null, 1)}\n`);
console.log(`한자 ${Object.keys(strokes).length}/${kanji.size}자 획순, 용어 ${glossary.length}개`);
