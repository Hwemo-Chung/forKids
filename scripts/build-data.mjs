import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SUBJECTS, kanjiIn, loadUnits, loadHangul, loadKana, loadKanji, loadWords, loadSpelling, loadStrokes, strokesOf, validate, validateHangul, validateKana, validateKanji, validateWords, validateSpelling } from './lib.mjs';
import { buildFonts } from './build-fonts.mjs';

const units = loadUnits();
const hangul = loadHangul();
const kana = loadKana();
const kanaStrokes = strokesOf(new Set(kana.flatMap((l) => [...l.letters, ...l.words.flatMap((w) => [...w[0]])])));
const kanji = loadKanji();
const words = loadWords();
const spelling = loadSpelling();
const errors = [...validate(units), ...validateHangul(hangul), ...validateKana(kana, kanaStrokes), ...validateKanji(kanji), ...validateWords(words), ...validateSpelling(spelling)];
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
const taught = SUBJECTS.filter((s) => units.some((u) => u.subject === s.id));
const count = taught.map((s) => `${s.grade}학년 ${s.ko} ${units.filter((u) => u.subject === s.id).length}`).join(', ');
const wordSummary = words.map(({ grade, steps }) => `${grade}학년 ${steps.flatMap((s) => s.words).length}개`).join(' ');
const spellSummary = spelling.map(({ grade, steps }) => `${grade}학년 ${steps.length}단계`).join(' ');
console.log(`검사 통과: ${units.length}단원 (${count}), 가나 ${kana.length}단계, 한자 ${kanji.map(({ grade, steps }) => `${grade}학년 ${steps.flatMap((s) => s.kanji).length}자`).join(' ')}, 낱말 ${wordSummary}, 맞춤법 ${spellSummary}`);
if (process.argv.includes('--check')) process.exit(0);

const out = path.join(ROOT, 'web/src/generated');
fs.mkdirSync(out, { recursive: true });
const write = (name, value) => fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify(value));
// 첫 화면은 단원 제목을 고른 학년 것만 받습니다. 목록에는 문항 수만 1주부터 차례로 적습니다.
const course = (s) => units.filter((u) => u.subject === s.id);
for (const s of taught) {
  if (course(s).some((u, i) => u.week !== i + 1)) throw new Error(`${s.id} 주차가 1주부터 이어지지 않음`);
}
write('index', { subjects: taught.map(({ dir, ...s }) => ({ ...s, questions: course(s).map((u) => u.quiz.length) })), hangul, kana,
  kanji: kanji.map(({ grade, steps }) => ({ grade, steps: steps.map((s) => [s.title, s.kanji.map((k) => k.c).join('')]) })),
  words: words.map(({ grade, steps }) => ({ grade, steps: steps.map((s) => [s.title, s.words.map((w) => w.w)]) })),
  spelling: spelling.map(({ grade, steps }) => ({ grade, steps: steps.map((s) => s.title) })) });
write('strokes-kana', kanaStrokes);
// 획순은 글자마다 한 번만 저장합니다. 배당 한자는 학년 파일에, 나머지는 rest에 있습니다.
const listed = new Set(kanji.flatMap(({ steps }) => steps.flatMap((s) => s.kanji.map((k) => k.c))));
write('strokes-rest', strokesOf([...kanjiIn(units)].filter((c) => !listed.has(c))));
for (const { grade, steps } of kanji) {
  write(`kanji-g${grade}`, steps.map(({ where, ...s }) => ({ ...s, kanji: s.kanji.map(({ where: _, ...k }) => k) })));
  write(`strokes-kanji-g${grade}`, strokesOf(steps.flatMap((s) => s.kanji.map((k) => k.c))));
}
for (const { grade, steps } of words) {
  write(`words-g${grade}`, steps.map(({ where, ...s }) => ({ ...s, words: s.words.map(({ where: _, ...w }) => w) })));
}
for (const { grade, steps } of spelling) {
  write(`spelling-g${grade}`, steps.map(({ where, ...s }) => ({ ...s, items: s.items.map(({ where: _, ...q }) => q) })));
}
for (const grade of new Set(taught.map((s) => s.grade))) {
  write(`titles-${grade}`, taught.filter((s) => s.grade === grade).flatMap(course).map(({ id, title, titleJa }) => ({ id, title, titleJa })));
}
const strokes = loadStrokes(units);
for (const s of taught) {
  const list = course(s).map(({ checks, where, ...u }) => ({ ...u, quiz: u.quiz.map(({ where: _, ...q }) => q) }));
  write(`units-${s.id}`, list);
}
const source = path.join(ROOT, 'web/src');
await buildFonts(JSON.stringify([SUBJECTS, units, hangul, kana, kanji, words, spelling]) + fs.readdirSync(source).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(source, f), 'utf8')).join(''), out);

const glossary = units.flatMap((u) => u.terms.map((t) => ({ subject: u.subject, unit: u.id, ...t })));
fs.writeFileSync(path.join(ROOT, 'curriculum/glossary.json'), `${JSON.stringify(glossary, null, 1)}\n`);
console.log(`한자 ${Object.keys(strokes).length}/${kanjiIn(units).size}자 획순, 용어 ${glossary.length}개`);
