import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { jamoParts } from '../web/src/strokes.js';
import { shapeOf } from '../web/src/shape.js';
import { untaught } from './letters.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KINDS = {
  korean: { ko: '국어', ja: '国語《こくご》', color: '#c2410c', soft: '#fff1e6' },
  writing: { ko: '국어 쓰기', ja: '作文《さくぶん》', color: '#be185d', soft: '#fdebf3' },
  english: { ko: '영어', ja: '英語《えいご》', color: '#6d28d9', soft: '#f3eeff' },
  math: { ko: '수학', ja: '算数《さんすう》', color: '#1d4ed8', soft: '#eaf1ff' },
  life: { ko: '생활', ja: '生活《せいかつ》', color: '#0e7490', soft: '#e5f5f9' },
  science: { ko: '과학', ja: '理科《りか》', color: '#047857', soft: '#e6f6ee' },
  social: { ko: '사회', ja: '社会《しゃかい》', color: '#a16207', soft: '#fdf5dc' },
  history: { ko: '역사', ja: '昔《むかし》のくらし', color: '#9f1239', soft: '#fdecef' },
};
const GRADES = [
  [1, ['korean', 'writing', 'math', 'life']],
  [2, ['korean', 'writing', 'math', 'life']],
  [3, ['korean', 'writing', 'english', 'math', 'science', 'social', 'history']],
  [4, ['korean', 'writing', 'math', 'science', 'social', 'english']],
];
// 3학년은 학년을 나누기 전에 만들었습니다. 이미 저장된 학습 기록이 이어지도록 이름 앞에 g3를 붙이지 않습니다.
export const SUBJECTS = GRADES.flatMap(([grade, kinds]) => kinds.map((kind) => ({
  id: grade === 3 ? kind : `g${grade}-${kind}`, grade, dir: grade === 3 ? kind : `g${grade}/${kind}`, ...KINDS[kind] })));

export const HAN = /[\p{Script=Han}々]/u;
export const RUBY = /([\p{Script=Han}々]+)《([^》]*)》/gu;

export function shuffle(list, seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((h / 2 ** 32) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const KEY = /^(goal|text|ja|term|read|write|dict|choice|short|blank|check):\s?(.*)$/;

export function parseUnits(src, subject, file) {
  const units = [];
  let u = null;
  let block = null;
  src.split('\n').forEach((raw, n) => {
    const line = raw.trim();
    const where = `${file}:${n + 1}`;
    if (!line) return;
    if (line.startsWith('## ')) {
      const [week, title, titleJa] = line.slice(3).split('|').map((s) => s.trim());
      u = { id: `${subject}-${String(week).padStart(2, '0')}`, subject, week: Number(week), title, titleJa,
        goal: '', text: [], ja: [], terms: [], read: [], write: [], dict: [], loose: {}, quiz: [], checks: [], where };
      units.push(u);
      block = null;
      return;
    }
    const m = line.match(KEY);
    if (!m) {
      if (!u || !block) throw new Error(`${where} 해석할 수 없는 줄: ${line}`);
      u[block].push(line);
      return;
    }
    const [, key, rest] = m;
    const f = rest.split('|').map((s) => s.trim());
    block = null;
    if (key === 'text' || key === 'ja') { block = key; if (rest) u[key].push(rest); }
    else if (key === 'goal') u.goal = rest;
    else if (key === 'term') u.terms.push({ word: f[0], ja: f[1], meaning: f[2], extra: f[3] ?? '' });
    else if (key === 'read') u.read.push({ q: f[0], a: f[1], why: f[2] });
    else if (key === 'write') u.write.push({ prompt: f[0], model: f[1] });
    else if (key === 'dict') { if (rest.includes('^')) u.loose[u.dict.length] = rest; u.dict.push(rest.replaceAll('^', ' ')); }
    else if (key === 'check') u.checks.push({ expr: rest, where });
    else if (key === 'choice') {
      const answer = f[1];
      const why = f.at(-1);
      const options = f.slice(1, -1);
      u.quiz.push({ type: 'choice', q: f[0], options: shuffle(options, u.id + f[0]), answer, why, where });
    } else u.quiz.push({ type: key, q: f[0], answers: f[1].split(';').map((s) => s.trim()), why: f[2], where });
  });
  return units;
}

export function loadUnits() {
  return SUBJECTS.flatMap((s) => {
    const dir = path.join(ROOT, 'content', s.dir);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort()
      .flatMap((f) => parseUnits(fs.readFileSync(path.join(dir, f), 'utf8'), s.id, `content/${s.dir}/${f}`));
  });
}

export function loadHangul() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'content/hangul/lessons.json'), 'utf8'));
}

export const loadKana = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'content/kana/lessons.json'), 'utf8'));

const KANJI = JSON.parse(fs.readFileSync(path.join(ROOT, 'curriculum/kanji-grades.json'), 'utf8'));
export function loadKanji() {
  return Object.keys(KANJI).map(Number).flatMap((grade) => {
    const file = path.join(ROOT, `content/kanji/g${grade}.md`);
    return fs.existsSync(file) ? [{ grade, steps: parseKanji(fs.readFileSync(file, 'utf8'), grade) }] : [];
  });
}
export function parseKanji(src, grade) {
  const steps = [];
  src.split('\n').forEach((raw, n) => {
    const line = raw.trim();
    const where = `content/kanji/g${grade}.md:${n + 1}`;
    if (!line) return;
    const f = line.replace(/^(## |ja: )/, '').split('|').map((s) => s.trim());
    if (line.startsWith('## ')) steps.push({ id: `g${grade}-${f[0].padStart(2, '0')}`, title: f[1], kanji: [], ja: [], where });
    else if (line.startsWith('ja: ')) steps.at(-1).ja.push([f[0], f[1]]);
    else steps.at(-1).kanji.push({ c: f[0], on: f[1], kun: f[2], ko: f[3], words: (f[4] ?? '').split('・').filter(Boolean), where });
  });
  return steps;
}
const rubyFault = (s) => {
  if ([...s.matchAll(RUBY)].some(([, , yomi]) => !/^[ぁ-ゖァ-ヺー]+$/.test(yomi))) return '후리가나가 가나가 아님';
  return HAN.test(s.replace(RUBY, '')) ? '후리가나 없는 한자' : null;
};
export function validateKanji(grades) {
  const errors = [];
  for (const { grade, steps } of grades) {
    const got = steps.flatMap((s) => s.kanji.map((k) => k.c));
    const missing = [...KANJI[grade]].filter((c) => !got.includes(c));
    const extra = got.filter((c, i) => !KANJI[grade].includes(c) || got.indexOf(c) !== i);
    if (missing.length) errors.push(`${grade}학년 배당 한자가 빠짐: ${missing.join('')}`);
    if (extra.length) errors.push(`${grade}학년에 겹치거나 없는 한자: ${extra.join('')}`);
    steps.forEach((s, i) => {
      const bad = (where, what) => errors.push(`${where} ${what}`);
      if (Number(s.id.split('-')[1]) !== i + 1 || !s.title) bad(s.where, '단계 번호나 제목이 맞지 않음');
      if (!s.kanji.length || s.kanji.length > 10) bad(s.where, `한자 ${s.kanji.length}자 (1~10자)`);
      if (s.ja.length !== 2 || s.ja.some(([a, b]) => !a || !b)) bad(s.where, '문장과 뜻 2개가 아님');
      s.ja.forEach(([line]) => { if (rubyFault(line)) bad(s.where, `${rubyFault(line)}: ${line}`); });
      for (const k of s.kanji) {
        if (!/^(-|[ァ-ヺー・]+)$/.test(k.on) || !/^(-|[ぁ-ゖー・()]+)$/.test(k.kun) || (k.on === '-' && k.kun === '-')) bad(k.where, `${k.c} 음독은 가타카나, 훈독은 히라가나로 적음`);
        if (!/^[가-힣 ]+ [가-힣]$/.test(k.ko ?? '')) bad(k.where, `${k.c} 뜻과 음을 '배울 학'처럼 적음`);
        if (k.words.length !== 2 || new Set(k.words).size !== 2) bad(k.where, `${k.c} 낱말이 2개가 아님`);
        for (const w of k.words) if (rubyFault(w) || !w.replace(RUBY, '$1').includes(k.c)) bad(k.where, `${k.c} 낱말을 다시 볼 것: ${w}`);
      }
    });
  }
  return errors;
}

export function kanjiIn(units) {
  const text = units.flatMap((u) => [u.titleJa, ...u.ja, ...u.terms.map((t) => t.ja)]).join('').replace(/《[^》]*》/g, '');
  return new Set([...text].filter((c) => HAN.test(c) && c !== '々'));
}

export const loadStrokes = (units) => strokesOf(kanjiIn(units));
export function strokesOf(chars) {
  const strokes = {};
  for (const c of chars) {
    const file = path.join(ROOT, 'node_modules/@madcat/kanjivg/dist/main', `${c.codePointAt(0).toString(16).padStart(5, '0')}.svg`);
    if (!fs.existsSync(file)) continue;
    strokes[c] = [...fs.readFileSync(file, 'utf8').matchAll(/<path[^>]*?\sd="([^"]+)"/g)].map((m) => m[1]);
  }
  return strokes;
}

const GRID_COLUMNS = 15;
export const validateKana = (lessons, strokes) => lessons.flatMap((l) => [
  ...l.letters.filter((c) => !strokes[c]).map((c) => `${l.id} 획순이 없는 글자: ${c}`),
  ...[...l.words.map((w) => w[0]), ...l.sentences].filter((s) => !/^[ぁ-ゖァ-ヺー。、 ]+$/.test(s)).map((s) => `${l.id} 가나가 아닌 글자: ${s}`),
  ...l.words.filter(([word]) => [...word].length * 2 + 1 > GRID_COLUMNS).map(([word]) => `${l.id} 한 줄에 두 번 쓸 수 없는 낱말: ${word}`),
  ...l.sentences.filter((s) => [...s].length > GRID_COLUMNS).map((s) => `${l.id} ${GRID_COLUMNS}칸을 넘는 문장: ${s}`),
]);
export function validateHangul(lessons) {
  return lessons.flatMap((l) => [
    ...l.letters.filter((c) => !jamoParts(c)).map((c) => `${l.id} 획순이 없는 글자: ${c}`),
    ...l.words.filter(([ko]) => [...ko].length * 2 + 1 > GRID_COLUMNS).map(([ko]) => `${l.id} 한 줄에 두 번 쓸 수 없는 낱말: ${ko}`),
    ...l.sentences.filter((s) => [...s].length > GRID_COLUMNS).map((s) => `${l.id} ${GRID_COLUMNS}칸을 넘는 문장: ${s}`),
  ]);
}

export function validate(units) {
  const errors = [];
  const bad = (u, msg) => errors.push(`${u.id} (${u.where}) ${msg}`);
  const rubyOk = (u, s) => {
    for (const [, , yomi] of s.matchAll(RUBY)) if (!/^[ぁ-ゖァ-ヺー]+$/.test(yomi)) bad(u, `후리가나가 가나가 아님: ${s}`);
    if (HAN.test(s.replace(RUBY, ''))) bad(u, `후리가나 없는 한자: ${s}`);
  };
  const seen = new Set();
  for (const u of units) {
    const shape = shapeOf(u.id);
    if (seen.has(u.id)) bad(u, '중복 단원');
    seen.add(u.id);
    if (!u.title || !u.titleJa || !u.goal) bad(u, '제목 또는 목표 없음');
    if (!u.text.length || !u.ja.length) bad(u, '지문 없음');
    if (u.terms.length !== shape.terms) bad(u, `용어 ${u.terms.length}개`);
    if (u.read.length !== shape.read || u.read.some((r) => !r.q || !r.a || !r.why)) bad(u, `읽기 질문 ${shape.read}개가 완전하지 않음`);
    if (u.write.length !== 2 || u.write.some((w) => !w.prompt || !w.model)) bad(u, '쓰기 2개가 완전하지 않음');
    if (u.dict.length !== 2) bad(u, '받아쓰기 2문장이 아님');
    u.dict.filter((d) => [...d].length > shape.dictLetters).forEach((d) => bad(u, `받아쓰기가 ${shape.dictLetters}칸을 넘음: ${d}`));
    if (/^g1-(korean|writing)$/.test(u.subject)) [...u.text, ...u.dict].forEach((s) => untaught(s, u.week).forEach((c) => bad(u, `아직 배우지 않은 글자 '${c}': ${s}`)));
    if (u.quiz.length !== shape.quiz) bad(u, `퀴즈 ${u.quiz.length}문항`);
    [u.titleJa ?? '', ...u.ja].forEach((s) => rubyOk(u, s));
    u.terms.forEach((t) => { if (!t.word || !t.ja || !t.meaning) bad(u, `용어 칸 부족: ${t.word}`); else rubyOk(u, t.ja); });
    // 3학년의 처음 여섯 과목은 되짚기 문항을 정하기 전에 만들었습니다.
    if (/^g|^writing$/.test(u.subject) && u.week > 3 && u.quiz.filter((q) => q.q.startsWith('되짚기: ')).length !== 1) bad(u, '앞 단원을 되짚는 문항이 하나가 아님');
    for (const q of u.quiz) {
      if (!q.why) bad(u, `해설 없음: ${q.q}`);
      if (q.type === 'choice' && (q.options.length !== shape.options || new Set(q.options).size !== shape.options)) bad(u, `보기가 서로 다른 ${shape.options}개가 아님: ${q.q}`);
      if (q.type === 'blank' && !q.q.includes('___')) bad(u, `빈칸 표시 없음: ${q.q}`);
    }
    for (const c of u.checks) {
      const [lhs, rhs] = c.expr.split('=');
      if (!/^[\d+\-*/(). ]+$/.test(lhs) || Math.abs(Function(`return (${lhs})`)() - Number(rhs)) > 1e-9) bad(u, `계산 검산 실패: ${c.expr}`);
    }
  }
  return errors;
}
