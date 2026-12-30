import { notify } from './ui.js';
import { shapeOf } from './shape.js';

const KEY = 'kids-bilingual-workbook';
const empty = () => ({ units: {}, wrong: {}, days: [], hangul: {}, kana: {}, memo: {}, checks: {}, settings: { furigana: true, big: false, rate: 0.85, grade: 3 } });
const blank = () => ({ reads: 0, answers: {}, writes: {}, dict: {}, best: 0 });

function complete(data) {
  const base = empty();
  return { ...base, ...data, settings: { ...base.settings, ...data?.settings },
    units: Object.fromEntries(Object.entries(data?.units ?? {}).map(([id, u]) => [id, { ...blank(), ...u }])) };
}

function load() {
  try {
    return complete(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return empty();
  }
}

export let state = load();
export function save() {
  // 저장 공간이 꽉 찼거나 브라우저가 저장을 막으면 setItem이 예외를 던집니다.
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    notify('기록을 저장하지 못했어요. 보호자에게 알려 주세요.');
  }
  window.dispatchEvent(new Event('progress'));
}
export function onOtherTab(changed) {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return;
    state = load();
    changed();
  });
}
export function unit(id) {
  state.units[id] ??= blank();
  return state.units[id];
}
export function touchToday() {
  const d = new Date();
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (!state.days.includes(day)) state.days.push(day);
  save();
}
// 맞힐 때마다 다음에 볼 날을 멀리 미루고, 틀리면 오늘 다시 봅니다. 키는 r:한자(읽기), w:글자(쓰기)입니다.
const WAIT = [0, 1, 3, 7, 14, 30];
export const today = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); };
export function mark(key, ok) {
  const [box, day] = state.memo[key] ?? [0, 0];
  if (!ok || day <= today()) {
    const next = ok ? Math.min(box + 1, WAIT.length - 1) : 0;
    state.memo[key] = [next, today() + WAIT[next]];
  }
  touchToday();
}
export const known = (key) => (state.memo[key]?.[0] ?? 0) > 0;
export const due = (kind) => Object.entries(state.memo).filter(([key, [, day]]) => key.startsWith(`${kind}:`) && day <= today()).map(([key]) => key.slice(2));
const isMap = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
export function replace(data) {
  if (!isMap(data) || !isMap(data.units) || !Object.values(data.units).every(isMap) || !Array.isArray(data.days)
    || !isMap(data.wrong ?? {}) || !isMap(data.hangul ?? {})) throw new Error('학습 기록 파일이 아닙니다');
  state = complete(data);
  save();
}
export function reset() { state = empty(); save(); }

export function progress(id) {
  const u = state.units[id] ?? blank();
  const shape = shapeOf(id);
  const written = Object.values(u.writes).filter((t) => t.trim()).length;
  return { read: u.reads > 0, ask: Object.keys(u.answers).length >= shape.read, write: written >= 2,
    dict: Object.values(u.dict).filter(Boolean).length >= 2, quiz: u.best >= shape.quiz - 1 };
}
export const stars = (id) => Object.values(progress(id)).filter(Boolean).length;
