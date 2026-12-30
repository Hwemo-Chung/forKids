import index from './generated/index.json';

const files = import.meta.glob(['./generated/titles-*.json', './generated/units-*.json', './generated/strokes-*.json', './generated/kanji-*.json'], { import: 'default' });
const read = (name) => files[`./generated/${name}.json`]();

export const data = { ...index, strokes: {}, kanjiSteps: {}, units: index.subjects.flatMap((s) => s.questions.map((questions, i) => (
  { id: `${s.id}-${String(i + 1).padStart(2, '0')}`, subject: s.id, week: i + 1, questions }))) };
const loaded = new Map();

function once(name, use) {
  if (!loaded.has(name)) {
    loaded.set(name, read(name).then(use).catch((e) => {
      loaded.delete(name);
      throw e;
    }));
  }
  return loaded.get(name);
}
const fill = (list) => {
  const more = new Map(list.map((u) => [u.id, u]));
  data.units = data.units.map((u) => ({ ...u, ...more.get(u.id) }));
};
export const loadTitles = (grade) => once(`titles-${grade}`, fill);
export const loadUnits = (subject) => once(`units-${subject}`, fill);
export const loadKanji = (grade) => once(`kanji-g${grade}`, (steps) => { data.kanjiSteps[grade] = steps; });
export const loadStrokes = (subject) => once(`strokes-${subject}`, (strokes) => { Object.assign(data.strokes, strokes); });
