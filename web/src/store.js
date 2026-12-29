const KEY = 'kids-bilingual-workbook';
const empty = () => ({ units: {}, wrong: {}, days: [], hangul: {}, settings: { furigana: true, big: false } });

function load() {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return empty();
  }
}

export let state = load();
export function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
export function unit(id) {
  state.units[id] ??= { reads: 0, answers: {}, writes: {}, dict: {}, best: 0 };
  return state.units[id];
}
export function touchToday() {
  const d = new Date();
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (!state.days.includes(day)) state.days.push(day);
  save();
}
export function replace(data) {
  if (!data || typeof data.units !== 'object' || !Array.isArray(data.days)) throw new Error('학습 기록 파일이 아닙니다');
  state = { ...empty(), ...data };
  save();
}
export function reset() { state = empty(); save(); }
// 5칸: 읽기, 질문, 쓰기, 받아쓰기, 퀴즈
export function stars(id) {
  const u = state.units[id];
  if (!u) return 0;
  return [u.reads > 0, Object.keys(u.answers).length >= 3, Object.values(u.writes).filter((t) => t.trim()).length >= 2,
    Object.values(u.dict).filter(Boolean).length >= 2, u.best >= 4].filter(Boolean).length;
}
