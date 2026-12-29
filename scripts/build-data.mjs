import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SUBJECTS, kanjiIn, loadUnits, loadHangul, loadStrokes, validate, validateHangul } from './lib.mjs';
import { buildFonts } from './build-fonts.mjs';

const units = loadUnits();
const hangul = loadHangul();
const errors = [...validate(units), ...validateHangul(hangul)];
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
const count = SUBJECTS.map((s) => `${s.ko} ${units.filter((u) => u.subject === s.id).length}`).join(', ');
console.log(`검사 통과: ${units.length}단원 (${count})`);
if (process.argv.includes('--check')) process.exit(0);

const out = path.join(ROOT, 'web/src/generated');
fs.mkdirSync(out, { recursive: true });
const write = (name, value) => fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify(value));
write('index', { subjects: SUBJECTS, hangul,
  units: units.map(({ id, subject, week, title, titleJa, quiz }) => ({ id, subject, week, title, titleJa, questions: quiz.length })) });
const strokes = loadStrokes(units);
for (const s of SUBJECTS) {
  const list = units.filter((u) => u.subject === s.id).map(({ checks, where, ...u }) => ({ ...u, quiz: u.quiz.map(({ where: _, ...q }) => q) }));
  write(`units-${s.id}`, list);
  write(`strokes-${s.id}`, Object.fromEntries([...kanjiIn(list)].filter((c) => strokes[c]).map((c) => [c, strokes[c]])));
}
const source = path.join(ROOT, 'web/src');
await buildFonts(JSON.stringify([SUBJECTS, units, hangul]) + fs.readdirSync(source).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(source, f), 'utf8')).join(''), out);

const glossary = units.flatMap((u) => u.terms.map((t) => ({ subject: u.subject, unit: u.id, ...t })));
fs.writeFileSync(path.join(ROOT, 'curriculum/glossary.json'), `${JSON.stringify(glossary, null, 1)}\n`);
console.log(`한자 ${Object.keys(strokes).length}/${kanjiIn(units).size}자 획순, 용어 ${glossary.length}개`);
