import { h } from './ui.js';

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

export function numberAt(d) {
  const [, x, y, cmd, rest] = d.match(/^[Mm]\s*([\d.]+)[\s,]*([\d.]+)\s*([A-Za-z])(.*)/);
  const n = rest.match(/-?(?:\d+\.?\d*|\.\d+)/g).map(Number);
  const own = cmd === cmd.toLowerCase();
  const [sx, sy] = [Number(x), Number(y)];
  const points = { h: [[n[0], own ? 0 : sy]], v: [[own ? 0 : sx, n[0]]] }[cmd.toLowerCase()]
    ?? Array.from({ length: { l: 1, q: 2, c: 3 }[cmd.toLowerCase()] }, (_, i) => [n[i * 2], n[i * 2 + 1]]);
  const ways = points.map(([px, py]) => (own ? [px, py] : [px - sx, py - sy]));
  const [dx, dy] = ways.find((w) => Math.hypot(...w) > 5) ?? ways.at(-1);
  const len = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / len, dy / len];
  const side = ux > 0.3 && uy > 0.3 ? 1 : -1;
  const along = 8 + 5 * Math.abs(uy);
  const at = [sx + ux * along + side * Math.abs(uy) * 8, sy + uy * along - Math.abs(ux) * 8];
  return at.map((v) => Math.round(Math.min(104, Math.max(5, v))));
}

const PEN = 8;
export function strokeView(paths, label) {
  const inks = paths.map((d) => h('path', { d, pathLength: 1, class: 'ink' }));
  const svg = h('svg', { viewBox: '0 0 109 109', class: 'strokes', role: 'img', 'aria-label': `${label} 획순, ${paths.length}획` },
    paths.map((d) => h('path', { d, class: 'ghost' })), inks,
    paths.map((d, i) => { const [x, y] = numberAt(d); return h('text', { x, y: y + 3 }, String(i + 1)); }));
  const play = () => inks.forEach((p, i) => p.animate(
    [{ strokeDashoffset: 1, opacity: 0 }, { strokeDashoffset: 0.99, opacity: 1, offset: 0.01 }, { strokeDashoffset: 0, opacity: 1 }],
    { duration: 650, delay: i * 750, fill: 'both', easing: 'ease-in-out' },
  ));
  svg.addEventListener('click', play);
  return h('figure', { class: 'stroke-box' }, svg, h('button', { class: 'btn small', onclick: play }, `▶ ${label} 획순 (${paths.length}획)`));
}

const CELL = 120;
const MIN_CELL = 44;

// 손가락이나 펜으로 따라 쓰는 칸. guide는 흐리게 깔리는 글자입니다.
export function pad(guide, { cols = [...guide].length, lang = 'ko' } = {}) {
  const chars = [...guide];
  const across = Math.min(cols, Math.floor((window.innerWidth - 72) / MIN_CELL));
  const rows = Math.ceil(chars.length / across);
  const font = lang === 'ja' ? 'Klee One' : 'Gowun Dodum';
  const canvas = h('canvas', { width: across * CELL, height: rows * CELL, class: 'pad', role: 'img', 'aria-label': `따라 쓰는 칸: ${guide}`, style: `max-width:${across * 96}px` });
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
  let penUsed = false;
  const at = (e) => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) * (canvas.width / r.width), (e.clientY - r.top) * (canvas.height / r.height)];
  };
  canvas.addEventListener('pointerdown', (e) => {
    const pen = e.pointerType === 'pen';
    if (e.button !== 0 || (!pen && (active || (penUsed && e.pointerType === 'touch')))) return;
    // 펜보다 손바닥이 먼저 닿으면 브라우저가 손바닥도 별개의 터치로 보냅니다.
    if (active) { strokes.pop(); paint(); }
    penUsed ||= pen;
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
  canvas.addEventListener('pointercancel', lift);
  return h('div', { class: 'pad-box' }, canvas, h('div', { class: 'row' },
    h('button', { class: 'btn small ghost', onclick: () => { strokes.pop(); paint(); } }, '한 획 지우기'),
    h('button', { class: 'btn small ghost', onclick: () => { strokes.length = 0; paint(); } }, '모두 지우기')));
}
