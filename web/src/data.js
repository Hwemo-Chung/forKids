import index from './generated/index.json';

const files = import.meta.glob(['./generated/units-*.json', './generated/strokes-*.json'], { import: 'default' });
const read = (name) => files[`./generated/${name}.json`]();

export const data = { ...index, strokes: {} };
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
export const loadUnits = (subject) => once(`units-${subject}`, (list) => {
  const full = new Map(list.map((u) => [u.id, u]));
  data.units = data.units.map((u) => ({ ...u, ...full.get(u.id) }));
});
export const loadStrokes = (subject) => once(`strokes-${subject}`, (strokes) => { Object.assign(data.strokes, strokes); });
