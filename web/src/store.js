import { notify } from './ui.js';

const KEY = 'kids-bilingual-workbook';
const empty = () => ({ units: {}, wrong: {}, days: [], hangul: {}, settings: { furigana: true, big: false, rate: 0.85 } });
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
  const written = Object.values(u.writes).filter((t) => t.trim()).length;
  return { read: u.reads > 0, ask: Object.keys(u.answers).length >= 3, write: written >= 2,
    dict: Object.values(u.dict).filter(Boolean).length >= 2, quiz: u.best >= 4 };
}
export const stars = (id) => Object.values(progress(id)).filter(Boolean).length;
