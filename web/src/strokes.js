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
  ㅍ: ['M22,29H87', 'M40,29V80', 'M69,29V80', 'M19,81H90'],
  ㅎ: ['M45,11L65,18', 'M24,34H86', 'M55,46C40,46 32,55 32,67C32,79 40,89 55,89C70,89 78,79 78,67C78,55 70,46 55,46'],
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
};
const COMPOUND = {
  ㄲ: 'ㄱㄱ', ㄸ: 'ㄷㄷ', ㅃ: 'ㅂㅂ', ㅆ: 'ㅅㅅ', ㅉ: 'ㅈㅈ', ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㅄ: 'ㅂㅅ',
  ㅐ: 'ㅏㅣ', ㅔ: 'ㅓㅣ', ㅒ: 'ㅑㅣ', ㅖ: 'ㅕㅣ', ㅘ: 'ㅗㅏ', ㅝ: 'ㅜㅓ', ㅚ: 'ㅗㅣ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ', ㅙ: 'ㅗㅏㅣ', ㅞ: 'ㅜㅓㅣ',
};

export function jamoParts(j) {
  if (J[j]) return J[j].map((d) => ({ d }));
  const parts = [...(COMPOUND[j] ?? '')];
  const w = 109 / parts.length;
  return parts.flatMap((p, i) => J[p].map((d) => ({ d, transform: `translate(${i * w},0) scale(${1 / parts.length},1)` })));
}

export function strokeView(strokes, label) {
  const list = strokes.map((s) => (typeof s === 'string' ? { d: s } : s));
  const paths = list.map((s) => h('path', { d: s.d, transform: s.transform, pathLength: 1, class: 'ink' }));
  const svg = h('svg', { viewBox: '0 0 109 109', class: 'strokes', role: 'img', 'aria-label': `${label} 획순` },
    list.map((s) => h('path', { d: s.d, transform: s.transform, class: 'ghost' })), paths);
  const play = () => paths.forEach((p, i) => p.animate(
    [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
    { duration: 650, delay: i * 750, fill: 'both', easing: 'ease-in-out' },
  ));
  svg.addEventListener('click', play);
  return h('figure', { class: 'stroke-box' }, svg, h('button', { class: 'btn small', onclick: play }, `▶ ${label} 획순 (${list.length}획)`));
}

// 손가락이나 펜으로 따라 쓰는 칸. guide는 흐리게 깔리는 글자입니다.
export function pad(guide, { cols = Math.max([...guide].length, 1), lang = 'ko' } = {}) {
  const chars = [...guide];
  const size = 120;
  const rows = Math.max(1, Math.ceil(chars.length / cols));
  const canvas = h('canvas', { width: cols * size, height: rows * size, class: 'pad', style: `max-width:${cols * 96}px` });
  const g = canvas.getContext('2d');
  const paint = () => {
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < cols * rows; i++) {
      const x = (i % cols) * size;
      const y = Math.floor(i / cols) * size;
      g.setLineDash([]);
      g.strokeStyle = '#c9a27a';
      g.lineWidth = 2;
      g.strokeRect(x + 1, y + 1, size - 2, size - 2);
      g.setLineDash([6, 6]);
      g.strokeStyle = '#ead9c6';
      g.beginPath();
      g.moveTo(x + size / 2, y);
      g.lineTo(x + size / 2, y + size);
      g.moveTo(x, y + size / 2);
      g.lineTo(x + size, y + size / 2);
      g.stroke();
      if (chars[i]) {
        g.fillStyle = 'rgba(0,0,0,.14)';
        g.font = `${size * 0.76}px ${lang === 'ja' ? "'Klee One'" : "'Gowun Dodum'"}, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(chars[i], x + size / 2, y + size / 2 + 4);
      }
    }
    g.setLineDash([]);
  };
  paint();
  document.fonts.load(`80px '${lang === 'ja' ? 'Klee One' : 'Gowun Dodum'}'`, guide).then(paint);
  let last = null;
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) * (canvas.width / r.width), (e.clientY - r.top) * (canvas.height / r.height)];
  };
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); last = pos(e); });
  canvas.addEventListener('pointermove', (e) => {
    if (!last) return;
    const next = pos(e);
    g.strokeStyle = '#1f2937';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(...last);
    g.lineTo(...next);
    g.stroke();
    last = next;
  });
  canvas.addEventListener('pointerup', () => { last = null; });
  canvas.addEventListener('pointercancel', () => { last = null; });
  return h('div', { class: 'pad-box' }, canvas, h('button', { class: 'btn small', onclick: paint }, '지우기'));
}
