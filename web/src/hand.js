import { joints, pointsOn, syllablePaths, jamoParts } from './strokes.js';
import { neighbors, syllable } from './text.js';

// 손글씨를 본보기 획과 견줍니다. 좌표는 모두 109×109 칸입니다.
const POINTS = 24;
const far = ([a, b], [c, d]) => Math.hypot(a - c, b - d);

function resample(line) {
  const steps = line.slice(1).map((p, i) => far(line[i], p));
  const whole = steps.reduce((n, s) => n + s, 0);
  if (!whole) return Array(POINTS).fill(line[0]);
  const out = [];
  let [i, passed] = [0, 0];
  for (let k = 0; k < POINTS; k++) {
    const goal = (whole * k) / (POINTS - 1);
    while (i < steps.length - 1 && passed + steps[i] < goal) passed += steps[i++];
    const t = steps[i] ? Math.min(1, (goal - passed) / steps[i]) : 0;
    out.push([0, 1].map((a) => line[i][a] + (line[i + 1][a] - line[i][a]) * t));
  }
  return out;
}
const frame = (points) => {
  const [[left, right], [top, bottom]] = [0, 1].map((a) => [Math.min(...points.map((p) => p[a])), Math.max(...points.map((p) => p[a]))]);
  return { x: (left + right) / 2, y: (top + bottom) / 2, size: Math.max(right - left, bottom - top, 1) };
};
const gap = (a, b) => a.reduce((n, p, i) => n + far(p, b[i]), 0) / a.length;
const spread = (a, b) => a.reduce((n, p) => n + Math.min(...b.map((q) => far(p, q))), 0) / a.length;

// ㅇ처럼 끝이 시작과 만나는 획은 어디서 시작했는지보다 모양과 방향을 봅니다.
const closed = (line, room) => far(line[0], line.at(-1)) < room;
function gapTo(line, model) {
  if (!closed(model, 6) || !closed(line, frame(line).size * 0.4)) return gap(line, model);
  const ring = line.slice(0, -1);
  return Math.min(...ring.map((_, i) => gap([...ring.slice(i), ...ring.slice(0, i), ring[i]], model)));
}
const turned = (line) => [...line].reverse();

// 쓴 획을 본보기와 같은 크기와 자리로 옮긴 뒤 획마다 얼마나 떨어졌는지 잽니다.
function fit(mine, model) {
  const [want, got] = [frame(model.flat()), frame(mine.flat())];
  const scale = got.size / want.size;
  const placed = mine.map((s) => s.map(([x, y]) => [(x - got.x) / scale + want.x, (y - got.y) / scale + want.y]));
  const gaps = placed.map((s, i) => gapTo(s, model[i]));
  return { want, got, scale, placed, gaps, mean: gaps.reduce((n, g) => n + g, 0) / gaps.length };
}

// 한 글자를 쓰는 여러 방법. ㅈ·ㅊ은 가로획과 삐침을 따로 쓰거나 이어 씁니다.
const ways = new Map();
function waysOf(paths, joined = []) {
  const key = `${joined}|${paths}`;
  if (!ways.has(key)) {
    const lines = paths.map(pointsOn);
    let all = [lines.map((l) => [l])];
    for (const at of joined) all = all.flatMap((way) => [way, way.map((l, i) => (i === at ? [[...lines[at], lines[at + 1].at(-1)]] : i === at + 1 ? [] : l))]);
    ways.set(key, all.map((way) => way.flat().map(resample)));
  }
  return ways.get(key);
}

const SMALL = 'ぁぃぅぇぉっゃゅょァィゥェォッャュョ';
const LARGE = 'あいうえおつやゆよアイウエオツヤユヨ';
const partner = (c) => LARGE[SMALL.indexOf(c)] ?? SMALL[LARGE.indexOf(c)];
const script = (c) => ['Hiragana', 'Katakana', 'Han'].findIndex((name) => new RegExp(`\\p{Script=${name}}`, 'u').test(c));
const JAMO = [...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣㅐㅔ'];
// 헷갈릴 수 있는 글자들. 작은 っ와 큰 つ는 모양이 같아서 크기로 따로 가립니다.
export function lookalikes(c, strokes = {}) {
  if (strokes[c]) return Object.entries(strokes).filter(([o]) => o !== c && o !== partner(c) && script(o) === script(c));
  return (syllable(c) ? neighbors(c) : JAMO.filter((j) => j !== c)).map((o) => [o, syllable(o) ? syllablePaths(o) : jamoParts(o)]);
}

function compare(c, mine, model, rivals) {
  const { want, got, scale, placed, gaps, mean } = fit(mine, model);
  const either = (s, m) => Math.min(gapTo(s, m), gapTo(turned(s), m));
  const moved = placed.findIndex((s, i) => either(s, model[i]) > 14 && model.some((m, j) => j !== i && either(s, m) < either(s, model[i]) * 0.5));
  const back = placed.findIndex((s, i) => gaps[i] > 12 && gapTo(turned(s), model[i]) < gaps[i] * 0.6);
  const [twin] = rivals.flatMap(([o, paths]) => waysOf(paths, joints(o)).filter((way) => way.length === mine.length).map((way) => [o, fit(mine, way).mean]))
    .filter(([, m]) => m < mean * 0.8).sort((a, b) => a[1] - b[1]);
  const off = (spread(placed.flat(), model.flat()) + spread(model.flat(), placed.flat())) / 2;
  const worst = gaps.indexOf(Math.max(...gaps));
  const fix = [];
  if (moved >= 0) fix.push(`${moved + 1}번째 획의 차례가 달라요. 획순을 다시 보세요.`);
  else if (back >= 0) fix.push(`${back + 1}번째 획을 반대쪽에서 시작해요.`);
  else if (twin) fix.push(`'${twin[0]}'처럼 보여요. 다른 곳을 찾아보세요.`);
  else if (gaps[worst] > 21) fix.push(`${worst + 1}번째 획의 모양이나 자리가 달라요.`);
  else if (off > 6) fix.push('본보기와 모양이 많이 달라요. 획이 만나는 곳을 견주어 보세요.');
  if (scale < 0.3) fix.push('글자가 너무 작아요.');
  // 작은 글자의 본보기는 큰 글자의 5분의 4 크기이고 칸의 아래쪽에 있습니다.
  if (SMALL.includes(c) && scale > 1.18 && got.y < want.y - 4) fix.push('작은 글자예요. 칸의 아래쪽에 더 작게 써요.');
  if (LARGE.includes(c) && scale < 0.62) fix.push('작은 글자로 보여요. 칸에 차게 써 보세요.');
  const place = [];
  if (scale < 0.68) place.push('글자가 작아요. 칸을 더 채워 써 보세요.');
  if (scale > 1.3) place.push('글자가 커요. 칸 안에 여백을 남겨 보세요.');
  const [dx, dy] = [got.x - want.x, got.y - want.y];
  if (Math.abs(dx) > 13) place.push(`글자가 ${dx > 0 ? '오른쪽' : '왼쪽'}으로 치우쳤어요.`);
  if (Math.abs(dy) > 13) place.push(`글자가 ${dy > 0 ? '아래' : '위'}로 치우쳤어요.`);
  return { ok: !fix.length, mean, stars: fix.length ? 1 : place.length || off > 3.5 ? 2 : 3, notes: [...fix, ...place].slice(0, 2) };
}

export function judge(c, strokes, paths, rivals = []) {
  const mine = strokes.map(resample);
  const mineWays = waysOf(paths, joints(c)).filter((way) => way.length === mine.length);
  if (!mineWays.length) return { ok: false, stars: 1, notes: [`${paths.length}획으로 쓰는 글자예요. 지금은 ${mine.length}획이에요.`] };
  return mineWays.map((way) => compare(c, mine, way, rivals)).sort((a, b) => b.ok - a.ok || a.mean - b.mean)[0];
}
