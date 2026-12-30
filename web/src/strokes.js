import { h } from './ui.js';
import { syllable } from './text.js';

// 한글 자모 획순 (109×109 칸)
const J = {
  ㄱ: ['M25,30H80Q80,62 62,86'],
  ㄴ: ['M28,22V80H86'],
  ㄷ: ['M28,27H83', 'M28,27V81H85'],
  ㄹ: ['M26,22H82V52', 'M27,52H82', 'M27,52V86H84'],
  ㅁ: ['M28,27V84', 'M28,27H81V84', 'M28,84H81'],
  ㅂ: ['M29,22V86', 'M80,22V86', 'M29,52H80', 'M29,86H80'],
  ㅅ: ['M57,22Q48,62 22,86', 'M52,47Q66,72 90,86'],
  ㅇ: ['M55,23C36,23 25,38 25,55C25,72 36,87 55,87C74,87 85,72 85,55C85,38 74,23 55,23'],
  ㅈ: ['M27,30H82', 'M57,30Q48,66 22,87', 'M52,56Q66,76 90,87'],
  ㅊ: ['M46,12L64,20', 'M27,35H82', 'M57,35Q48,68 22,89', 'M52,59Q66,79 90,89'],
  ㅋ: ['M25,28H80Q80,60 62,87', 'M26,54H74'],
  ㅌ: ['M28,26H83', 'M28,53H80', 'M28,26V84H85'],
  ㅍ: ['M20,29H89', 'M42,29V80', 'M69,29V80', 'M14,81H94'],
  ㅎ: ['M45,8L65,15', 'M24,29H86', 'M55,48C40,48 32,57 32,69C32,81 40,91 55,91C70,91 78,81 78,69C78,57 70,48 55,48'],
  ㅏ: ['M48,12V97', 'M48,53H82'],
  ㅑ: ['M48,12V97', 'M48,42H82', 'M48,66H82'],
  ㅓ: ['M27,53H62', 'M62,12V97'],
  ㅕ: ['M27,42H62', 'M27,66H62', 'M62,12V97'],
  ㅗ: ['M54,27V68', 'M13,69H96'],
  ㅛ: ['M39,30V68', 'M70,30V68', 'M13,69H96'],
  ㅜ: ['M13,40H96', 'M54,40V85'],
  ㅠ: ['M13,40H96', 'M39,40V83', 'M70,40V83'],
  ㅡ: ['M13,55H96'],
  ㅣ: ['M55,12V97'],
  ㅐ: ['M34,12V97', 'M34,53H72', 'M72,12V97'],
  ㅒ: ['M34,12V97', 'M34,42H72', 'M34,66H72', 'M72,12V97'],
  ㅔ: ['M16,53H48', 'M48,14V95', 'M78,10V99'],
  ㅖ: ['M16,42H48', 'M16,66H48', 'M48,14V95', 'M78,10V99'],
  ㅘ: ['M35,42V72', 'M8,73H62', 'M76,10V99', 'M76,50H101'],
  ㅙ: ['M29,42V72', 'M6,73H51', 'M63,12V97', 'M63,50H90', 'M90,10V99'],
  ㅚ: ['M39,40V72', 'M10,73H68', 'M86,10V99'],
  ㅝ: ['M8,38H62', 'M35,38V88', 'M52,60H80', 'M80,10V99'],
  ㅞ: ['M6,38H52', 'M29,38V88', 'M42,60H67', 'M67,12V97', 'M92,10V99'],
  ㅟ: ['M10,40H68', 'M39,40V88', 'M86,10V99'],
  ㅢ: ['M10,72H70', 'M86,10V99'],
};
const PAIRS = {
  ㄲ: 'ㄱㄱ', ㄸ: 'ㄷㄷ', ㅃ: 'ㅂㅂ', ㅆ: 'ㅅㅅ', ㅉ: 'ㅈㅈ', ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ',
};

const half = (d, left) => {
  const x = (n) => Math.round(left + n * 0.56);
  const y = (n) => Math.round(10 + n * 0.82);
  return d.replace(/([A-Z ])(\d+)(?:,(\d+))?/g, (_, cmd, a, b) => cmd + (b ? `${x(a)},${y(b)}` : cmd === 'V' ? y(a) : x(a)));
};

export function jamoParts(j) {
  if (J[j]) return J[j];
  return PAIRS[j] && [...PAIRS[j]].flatMap((part, i) => J[part].map((d) => half(d, i ? 47 : 0)));
}

// 음절에서 ㅈ·ㅊ의 가로획이 몇 번째 획인지. 가로획과 삐침은 한 획으로 이어 써도 됩니다.
export function joints(c) {
  const s = syllable(c);
  const basic = (s ? [s.cho, s.jung, s.jong] : [c]).flatMap((j) => [...(PAIRS[j] ?? j ?? '')]);
  let at = 0;
  return basic.flatMap((j) => {
    const start = at;
    at += J[j]?.length ?? 0;
    return j === 'ㅈ' ? [start] : j === 'ㅊ' ? [start + 1] : [];
  });
}

const SIZE = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, S: 4 };
export function pointsOn(d) {
  const out = [];
  let [x, y] = [0, 0];
  let turn = null;
  for (const [, cmd, args] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const type = cmd.toUpperCase();
    const own = cmd !== type;
    const n = (args.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
    for (let i = 0; i < n.length; i += SIZE[type]) {
      const part = n.slice(i, i + SIZE[type]);
      const at = (k) => [part[k] + (own ? x : 0), part[k + 1] + (own ? y : 0)];
      const from = [x, y];
      const knots = { M: () => [at(0)], L: () => [from, at(0)], H: () => [from, [part[0] + (own ? x : 0), y]], V: () => [from, [x, part[0] + (own ? y : 0)]],
        Q: () => [from, at(0), at(2)], C: () => [from, at(0), at(2), at(4)], S: () => [from, turn ?? from, at(0), at(2)] }[type]();
      [x, y] = knots.at(-1);
      turn = 'CS'.includes(type) ? [2 * x - knots.at(-2)[0], 2 * y - knots.at(-2)[1]] : null;
      const steps = knots.length > 1 ? 12 : 0;
      for (let s = Math.min(1, steps); s <= steps; s++) {
        let level = knots;
        while (level.length > 1) level = level.slice(1).map((q, k) => q.map((v, j) => level[k][j] + (v - level[k][j]) * (s / steps)));
        out.push(level[0]);
      }
    }
  }
  return out;
}

// 자모의 획을 음절 칸 안에 놓습니다. 칸은 [왼쪽, 위, 오른쪽, 아래]입니다.
function place(paths, [x0, y0, x1, y1]) {
  const points = paths.flatMap(pointsOn);
  const axis = (a, from, to) => {
    const [low, high] = [Math.min(...points.map((p) => p[a])), Math.max(...points.map((p) => p[a]))];
    return high - low < 1 ? () => (from + to) / 2 : (n) => Math.round((from + ((n - low) * (to - from)) / (high - low)) * 10) / 10;
  };
  const [fx, fy] = [axis(0, x0, x1), axis(1, y0, y1)];
  return paths.map((d) => d.replace(/([A-Z])([^A-Z]*)/g, (_, cmd, args) => cmd + args.match(/-?\d+\.?\d*/g).map(Number)
    .map((n, i) => (cmd === 'H' ? fx(n) : cmd === 'V' || i % 2 ? fy(n) : fx(n))).join(',')));
}
const BOX = {
  tall: { cho: [12, 24, 50, 84], ㅣ: [80, 8, 80, 102], ㅏ: [66, 8, 97, 102], ㅑ: [66, 8, 97, 102], ㅓ: [56, 8, 84, 102], ㅕ: [56, 8, 84, 102], wide: [58, 8, 99, 102] },
  tallJong: { cho: [14, 10, 50, 52], ㅣ: [80, 6, 80, 60], ㅏ: [66, 6, 96, 60], ㅑ: [66, 6, 96, 60], ㅓ: [56, 6, 84, 60], ㅕ: [56, 6, 84, 60], wide: [58, 6, 98, 60], jong: [28, 68, 90, 102] },
  flat: { cho: [30, 10, 79, 50], ㅡ: [8, 78, 101, 78], ㅗ: [8, 58, 101, 88], ㅛ: [8, 58, 101, 88], ㅜ: [8, 64, 101, 102], ㅠ: [8, 64, 101, 102] },
  flatJong: { cho: [32, 6, 77, 34], ㅡ: [8, 52, 101, 52], ㅗ: [8, 40, 101, 57], ㅛ: [8, 40, 101, 57], ㅜ: [8, 45, 101, 66], ㅠ: [8, 45, 101, 66], jong: [28, 72, 82, 102] },
};
export function syllablePaths(c) {
  const s = syllable(c);
  if (!s) return jamoParts(c);
  const [cho, jung, jong] = [s.cho, s.jung, s.jong].map((j) => (j ? jamoParts(j) : []));
  if ('ㅘㅙㅚㅝㅞㅟㅢ'.includes(s.jung)) {
    const top = 'ㅝㅞㅟ'.includes(s.jung) ? [14, 6, 54, 32] : s.jung === 'ㅢ' ? [14, 14, 62, 60] : [14, 10, 56, 38];
    if (!jong.length) return [...place(cho, top), ...jung];
    const low = (paths, [x0, y0, x1, y1]) => place(paths, [x0, y0 * 0.62, x1, y1 * 0.62]);
    const points = jung.flatMap(pointsOn);
    const own = [0, 1].map((a) => [Math.min(...points.map((p) => p[a])), Math.max(...points.map((p) => p[a]))]);
    return [...low(cho, top), ...low(jung, [own[0][0], own[1][0], own[0][1], own[1][1]]), ...place(jong, [28, 70, 90, 102])];
  }
  const kind = 'ㅗㅛㅜㅠㅡ'.includes(s.jung) ? 'flat' : 'tall';
  const box = BOX[jong.length ? `${kind}Jong` : kind];
  return [...place(cho, box.cho), ...place(jung, box[s.jung] ?? box.wide), ...(jong.length ? place(jong, box.jong) : [])];
}

export const numberBox = (i, size) => [String(i + 1).length * size * 0.58, size * 0.74];
export function numbersAt(paths, size) {
  const lines = paths.map(pointsOn);
  const ink = lines.flat();
  const placed = [];
  lines.forEach(([[sx, sy]], i) => {
    const [w, tall] = numberBox(i, size);
    const reach = size * 2.6 + w + 3;
    const near = ink.filter(([px, py]) => Math.abs(px - sx) < reach && Math.abs(py - sy) < reach);
    let best = null;
    for (let r = size * 0.6; r <= size * 2.6 && !(best?.cost <= r * 0.8); r += size * 0.2) {
      for (let k = 0; k < 24; k++) {
        const x = sx + r * Math.cos((k * Math.PI) / 12);
        const y = sy + r * Math.sin((k * Math.PI) / 12);
        if (x < w / 2 || x > 109 - w / 2 || y < tall / 2 || y > 109 - tall / 2) continue;
        let cost = r * 0.8;
        for (const o of placed) if (Math.abs(o.x - x) < (o.w + w) / 2 + 0.6 && Math.abs(o.y - y) < (o.tall + tall) / 2 + 0.6) cost += 1000;
        for (const [px, py] of near) {
          if (best && cost >= best.cost) break;
          const dx = Math.max(0, Math.abs(px - x) - w / 2);
          const dy = Math.max(0, Math.abs(py - y) - tall / 2);
          if (dx < 3 && dy < 3) cost += Math.max(0, 3 - Math.sqrt(dx * dx + dy * dy));
        }
        if (!best || cost < best.cost) best = { x, y, w, tall, cost };
      }
    }
    placed.push(best);
  });
  return placed.map(({ x, y }) => [x, y].map((v) => Math.round(v * 10) / 10));
}

const PEN = 8;
export function strokeView(paths, label) {
  const inks = paths.map((d) => h('path', { d, pathLength: 1, class: 'ink' }));
  const svg = h('svg', { viewBox: '0 0 109 109', class: 'strokes', role: 'img', 'aria-label': `${label} 획순, ${paths.length}획` },
    paths.map((d) => h('path', { d, class: 'ghost' })), inks,
    numbersAt(paths, 9).map(([x, y], i) => h('text', { x, y: y + 3.2 }, String(i + 1))));
  const play = () => inks.forEach((p, i) => p.animate(
    [{ strokeDashoffset: 1, opacity: 0 }, { strokeDashoffset: 0.99, opacity: 1, offset: 0.01 }, { strokeDashoffset: 0, opacity: 1 }],
    { duration: 650, delay: i * 750, fill: 'both', easing: 'ease-in-out' },
  ));
  svg.addEventListener('click', play);
  return h('figure', { class: 'stroke-box' }, svg, h('button', { class: 'btn small', onclick: play }, `▶ ${label} 획순 (${paths.length}획)`));
}

export const CELL = 120;
const MIN_CELL = 44;
// 펜을 쓴 뒤 잠깐은 다른 칸에서도 손바닥이 닿은 것을 무시합니다.
const PALM_WAIT = 60000;
let penAt = -Infinity;

// 손가락이나 펜으로 따라 쓰는 칸. guide는 흐리게 깔리는 글자입니다.
export function pad(guide, { cols = [...guide].length, lang = 'ko', size = 96 } = {}) {
  const chars = [...guide];
  const across = Math.min(cols, Math.floor((window.innerWidth - 72) / MIN_CELL));
  const rows = Math.ceil(chars.length / across);
  const font = lang === 'ja' ? 'Klee One' : 'Gowun Dodum';
  const canvas = h('canvas', { width: across * CELL, height: rows * CELL, class: 'pad', role: 'img', 'aria-label': `따라 쓰는 칸: ${guide}`, style: `max-width:${across * size}px` });
  const g = canvas.getContext('2d');
  const strokes = [];

  const line = (points) => {
    g.strokeStyle = g.fillStyle = '#1f2937';
    g.lineWidth = PEN;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    if (points.length === 1) {
      g.arc(...points[0], PEN / 2, 0, Math.PI * 2);
      g.fill();
      return;
    }
    points.forEach((p) => g.lineTo(...p));
    g.stroke();
  };
  const paint = () => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < across * rows; i++) {
      const x = (i % across) * CELL;
      const y = Math.floor(i / across) * CELL;
      g.setLineDash([]);
      g.strokeStyle = '#c9a27a';
      g.lineWidth = 2;
      g.strokeRect(x + 1, y + 1, CELL - 2, CELL - 2);
      g.setLineDash([6, 6]);
      g.strokeStyle = '#ead9c6';
      g.beginPath();
      g.moveTo(x + CELL / 2, y);
      g.lineTo(x + CELL / 2, y + CELL);
      g.moveTo(x, y + CELL / 2);
      g.lineTo(x + CELL, y + CELL / 2);
      g.stroke();
      if (chars[i]) {
        g.fillStyle = 'rgba(0,0,0,.2)';
        g.font = `${CELL * 0.76}px '${font}', sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(chars[i], x + CELL / 2, y + CELL / 2 + 4);
      }
    }
    g.setLineDash([]);
    strokes.forEach(line);
  };
  paint();
  document.fonts.load(`80px '${font}'`, guide).then(paint);

  let active = null;
  const at = (e) => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) * (canvas.width / r.width), (e.clientY - r.top) * (canvas.height / r.height)];
  };
  canvas.addEventListener('pointerdown', (e) => {
    const pen = e.pointerType === 'pen';
    if (e.button !== 0 || (!pen && (active || (e.pointerType === 'touch' && performance.now() - penAt < PALM_WAIT)))) return;
    // 펜보다 손바닥이 먼저 닿으면 브라우저가 손바닥도 별개의 터치로 보냅니다.
    if (active) { strokes.pop(); paint(); }
    if (pen) penAt = performance.now();
    active = { id: e.pointerId, points: [at(e)] };
    strokes.push(active.points);
    canvas.setPointerCapture(e.pointerId);
    line(active.points);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== active?.id) return;
    // iPadOS 구버전에는 getCoalescedEvents가 없고, 있어도 빈 배열을 줄 때가 있습니다.
    const steps = [...(e.getCoalescedEvents?.() ?? []), e].map(at);
    line([active.points.at(-1), ...steps]);
    active.points.push(...steps);
  });
  const lift = (e) => { if (e.pointerId === active?.id) active = null; };
  canvas.addEventListener('pointerup', lift);
  // 기기가 손바닥으로 보고 취소한 터치는 획으로 남기지 않습니다.
  canvas.addEventListener('pointercancel', (e) => {
    if (e.pointerId !== active?.id) return;
    strokes.splice(strokes.indexOf(active.points), 1);
    active = null;
    paint();
  });
  const tools = {
    across,
    ink: () => strokes,
    erase: (wrong) => { strokes.splice(0, strokes.length, ...strokes.filter((s) => !wrong(s))); paint(); },
    // 본보기 획을 겹쳐 보여 줍니다. [획들, 몇째 칸, 몇째 줄]
    reveal: (models) => models.forEach(([paths, col, row]) => {
      g.save();
      g.translate(col * CELL, row * CELL);
      g.scale(CELL / 109, CELL / 109);
      Object.assign(g, { strokeStyle: 'rgba(194,65,12,.55)', lineWidth: 4, lineCap: 'round', lineJoin: 'round' });
      paths.forEach((d) => g.stroke(new Path2D(d)));
      g.restore();
    }),
  };
  return Object.assign(h('div', { class: 'pad-box' }, canvas, h('div', { class: 'row' },
    h('button', { class: 'btn small ghost', onclick: () => { strokes.pop(); paint(); } }, '한 획 지우기'),
    h('button', { class: 'btn small ghost', onclick: () => { strokes.length = 0; paint(); } }, '모두 지우기'))), tools);
}
