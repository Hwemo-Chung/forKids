import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { jamoParts } from '../web/src/strokes.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SUBJECTS = [
  { id: 'korean', ko: '국어', ja: '国語《こくご》', color: '#c2410c', soft: '#fff1e6' },
  { id: 'english', ko: '영어', ja: '英語《えいご》', color: '#6d28d9', soft: '#f3eeff' },
  { id: 'math', ko: '수학', ja: '算数《さんすう》', color: '#1d4ed8', soft: '#eaf1ff' },
  { id: 'science', ko: '과학', ja: '理科《りか》', color: '#047857', soft: '#e6f6ee' },
  { id: 'social', ko: '사회', ja: '社会《しゃかい》', color: '#a16207', soft: '#fdf5dc' },
  { id: 'history', ko: '역사', ja: '昔《むかし》のくらし', color: '#9f1239', soft: '#fdecef' },
];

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
        goal: '', text: [], ja: [], terms: [], read: [], write: [], dict: [], quiz: [], checks: [], where };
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
    else if (key === 'dict') u.dict.push(rest);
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
    const dir = path.join(ROOT, 'content', s.id);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort()
      .flatMap((f) => parseUnits(fs.readFileSync(path.join(dir, f), 'utf8'), s.id, `content/${s.id}/${f}`));
  });
}

export function loadHangul() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'content/hangul/lessons.json'), 'utf8'));
}

export function kanjiIn(units) {
  const text = units.flatMap((u) => [u.titleJa, ...u.ja, ...u.terms.map((t) => t.ja)]).join('').replace(/《[^》]*》/g, '');
  return new Set([...text].filter((c) => HAN.test(c) && c !== '々'));
}

export function loadStrokes(units) {
  const strokes = {};
  for (const c of kanjiIn(units)) {
    const file = path.join(ROOT, 'node_modules/@madcat/kanjivg/dist/main', `${c.codePointAt(0).toString(16).padStart(5, '0')}.svg`);
    if (!fs.existsSync(file)) continue;
    strokes[c] = [...fs.readFileSync(file, 'utf8').matchAll(/<path[^>]*?\sd="([^"]+)"/g)].map((m) => m[1]);
  }
  return strokes;
}

const GRID_COLUMNS = 15;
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
    if (seen.has(u.id)) bad(u, '중복 단원');
    seen.add(u.id);
    if (!u.title || !u.titleJa || !u.goal) bad(u, '제목 또는 목표 없음');
    if (!u.text.length || !u.ja.length) bad(u, '지문 없음');
    if (u.terms.length !== 4) bad(u, `용어 ${u.terms.length}개`);
    if (u.read.length !== 3 || u.read.some((r) => !r.q || !r.a || !r.why)) bad(u, '읽기 질문 3개가 완전하지 않음');
    if (u.write.length !== 2 || u.write.some((w) => !w.prompt || !w.model)) bad(u, '쓰기 2개가 완전하지 않음');
    if (u.dict.length !== 2) bad(u, '받아쓰기 2문장이 아님');
    u.dict.filter((d) => [...d].length > GRID_COLUMNS * 2).forEach((d) => bad(u, `받아쓰기가 원고지 두 줄을 넘음: ${d}`));
    if (u.quiz.length !== 5) bad(u, `퀴즈 ${u.quiz.length}문항`);
    [u.titleJa ?? '', ...u.ja].forEach((s) => rubyOk(u, s));
    u.terms.forEach((t) => { if (!t.word || !t.ja || !t.meaning) bad(u, `용어 칸 부족: ${t.word}`); else rubyOk(u, t.ja); });
    for (const q of u.quiz) {
      if (!q.why) bad(u, `해설 없음: ${q.q}`);
      if (q.type === 'choice' && (q.options.length !== 4 || new Set(q.options).size !== 4)) bad(u, `보기가 서로 다른 4개가 아님: ${q.q}`);
      if (q.type === 'blank' && !q.q.includes('___')) bad(u, `빈칸 표시 없음: ${q.q}`);
    }
    for (const c of u.checks) {
      const [lhs, rhs] = c.expr.split('=');
      if (!/^[\d+\-*/(). ]+$/.test(lhs) || Math.abs(Function(`return (${lhs})`)() - Number(rhs)) > 1e-9) bad(u, `계산 검산 실패: ${c.expr}`);
    }
  }
  return errors;
}
