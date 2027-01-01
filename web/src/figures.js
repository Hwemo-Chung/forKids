const CHARTS = new Set(['bar', 'line', 'band', 'pie']);
const FIGURES = new Set([...CHARTS, 'dot', 'grid', 'ruler', 'protractor', 'svg']);
const SVG_ELEMENTS = new Set(['svg', 'g', 'line', 'polyline', 'polygon', 'rect', 'circle', 'ellipse', 'path', 'text']);
const SVG_ATTRS = {
  svg: new Set(['xmlns', 'viewBox', 'width', 'height']),
  g: new Set(['opacity']),
  line: new Set(['x1', 'y1', 'x2', 'y2', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-dasharray', 'opacity']),
  polyline: new Set(['points', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity']),
  polygon: new Set(['points', 'fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'opacity']),
  rect: new Set(['x', 'y', 'width', 'height', 'rx', 'ry', 'fill', 'stroke', 'stroke-width', 'opacity']),
  circle: new Set(['cx', 'cy', 'r', 'fill', 'stroke', 'stroke-width', 'opacity']),
  ellipse: new Set(['cx', 'cy', 'rx', 'ry', 'fill', 'stroke', 'stroke-width', 'opacity']),
  path: new Set(['d', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'opacity']),
  text: new Set(['x', 'y', 'fill', 'stroke', 'stroke-width', 'font-size', 'font-family', 'font-weight', 'text-anchor', 'dominant-baseline', 'opacity']),
};
const NUMBER = /^-?\d+(?:\.\d+)?$/;
const fmt = (n) => Number(n.toFixed(2)).toString();
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
const svg = (width, height, content, unit = 'px') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}${unit}" height="${height}${unit}">${content}</svg>`;
const points = (source = '') => source.trim().split(/\s+/).filter(Boolean).map((item) => item.split(',').map(Number));
const polygons = (source = '') => source.split(';').map((part) => points(part)).filter((part) => part.length);

export function parseFigure(fields) {
  const [head = '', body = '', ...tail] = fields;
  const alt = tail.at(-1) ?? '';
  const type = head.trim().split(/\s+/, 1)[0].toLowerCase();
  if (type === 'grid') {
    const size = head.match(/^grid\s+(\d+)x(\d+)$/i);
    const metadata = tail.filter((v) => v.startsWith('labels:') || v.startsWith('axis:'));
    const description = tail.find((v) => !metadata.includes(v)) ?? '';
    const details = tail.filter((v) => metadata.includes(v));
    const labels = details.filter((v) => v.startsWith('labels:')).flatMap((v) => v.slice(7).split(';').map((label) => {
      const match = label.trim().match(/^(.+?)\s*=\s*(-?\d+)\s*,\s*(-?\d+)$/);
      return { label: match?.[1]?.trim() ?? '', point: [Number(match?.[2]), Number(match?.[3])] };
    }));
    const axes = details.filter((v) => v.startsWith('axis:')).flatMap((v) => v.slice(5).split(';').map((axis) => axis.split('>').map((p) => p.trim().split(',').map(Number))));
    const unknown = tail.filter((v) => v !== description && !metadata.includes(v));
    return { type, columns: Number(size?.[1]), rows: Number(size?.[2]), polygons: polygons(body), labels, axes, unknown, alt: description };
  }
  if (type === 'svg') return { type, source: body, alt };
  if (type === 'dot') return { type, values: body.split(',').map((n) => Number(n.trim())), alt };
  if (type === 'ruler') {
    const match = body.match(/^(\d+(?:\.\d+)?)\s*(mm|cm)$/i);
    return { type, mm: Number(match?.[1]) * (match?.[2]?.toLowerCase() === 'cm' ? 10 : 1), alt };
  }
  if (type === 'protractor') return { type, angle: Number(body.replace(/°/g, '').trim()), alt };
  return { type, values: body.split(',').map((item) => {
    const match = item.trim().match(/^(.+?)\s+(-?\d+(?:\.\d+)?)$/);
    return { label: match?.[1]?.trim() ?? '', value: Number(match?.[2]) };
  }), alt };
}

const inBounds = (point, columns, rows) => Array.isArray(point) && point.length === 2
  && point.every(Number.isInteger) && point[0] >= 0 && point[0] <= columns && point[1] >= 0 && point[1] <= rows;
const samePoint = (a, b) => a[0] === b[0] && a[1] === b[1];
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
const between = (a, b, c) => b[0] >= Math.min(a[0], c[0]) && b[0] <= Math.max(a[0], c[0])
  && b[1] >= Math.min(a[1], c[1]) && b[1] <= Math.max(a[1], c[1]);
const area = (ring) => ring.reduce((n, p, i) => n + p[0] * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * p[1], 0);
const onSegment = (a, b, p) => cross(a, b, p) === 0 && between(a, p, b);
function intersects(a, b, c, d) {
  const abC = cross(a, b, c);
  const abD = cross(a, b, d);
  const cdA = cross(c, d, a);
  const cdB = cross(c, d, b);
  return (abC === 0 && onSegment(a, b, c)) || (abD === 0 && onSegment(a, b, d))
    || (cdA === 0 && onSegment(c, d, a)) || (cdB === 0 && onSegment(c, d, b))
    || (abC < 0) !== (abD < 0) && (cdA < 0) !== (cdB < 0);
}

function ringError(ring, columns, rows) {
  if (!Array.isArray(ring) || ring.length < 3 || ring.some((p) => !inBounds(p, columns, rows))) return '꼭짓점은 모눈 안의 정수 좌표 3개 이상으로 적음';
  if (new Set(ring.map(([x, y]) => `${x},${y}`)).size !== ring.length) return '한 도형의 꼭짓점이 겹침';
  for (let i = 0; i < ring.length; i++) {
    const [a, b, c] = [ring[(i + ring.length - 1) % ring.length], ring[i], ring[(i + 1) % ring.length]];
    if (cross(a, b, c) === 0 && !between(a, b, c)) return '같은 변을 되짚는 도형';
  }
  if (!area(ring)) return '넓이가 0인 도형';
  for (let i = 0; i < ring.length; i++) {
    for (let j = i + 1; j < ring.length; j++) {
      if (j === i + 1 || i === 0 && j === ring.length - 1) continue;
      if (intersects(ring[i], ring[(i + 1) % ring.length], ring[j], ring[(j + 1) % ring.length])) return '변이 서로 교차하는 도형';
    }
  }
  return null;
}

function svgSourceError(source) {
  const bad = (message) => `SVG ${message}`;
  if (typeof source !== 'string' || !source || source.length > 8192) return bad('그림이 비었거나 8192자를 넘음');
  let stack = [];
  let root = null;
  let rootViewBox = null;
  let count = 0;
  let at = 0;
  for (const match of source.matchAll(/<[^>]*>|[^<]+/g)) {
    if (match.index !== at) return bad('태그가 아닌 꺾쇠괄호가 있음');
    at += match[0].length;
    const token = match[0];
    if (!token.startsWith('<')) {
      if (token.trim() && stack.at(-1) !== 'text') return bad('글자는 text 안에서만 쓸 수 있음');
      if (/[&<>]/.test(token)) return bad('글자에 XML 특수 문자를 쓸 수 없음');
      continue;
    }
    if (token.startsWith('<!') || token.startsWith('<?')) return bad('주석·선언을 쓸 수 없음');
    const close = token.match(/^<\/([A-Za-z][\w-]*)\s*>$/);
    if (close) {
      if (stack.pop() !== close[1]) return bad('태그 짝이 맞지 않음');
      continue;
    }
    const open = token.match(/^<([A-Za-z][\w-]*)(.*?)>$/s);
    if (!open) return bad('태그 형식이 맞지 않음');
    const [, tag] = open;
    if (!SVG_ELEMENTS.has(tag)) return bad(`허용되지 않은 요소: ${tag}`);
    if (!stack.length) {
      if (root || tag !== 'svg') return bad('svg 요소 하나만 허용함');
      root = tag;
    }
    let rest = open[2].trim();
    const selfClosing = rest.endsWith('/');
    if (selfClosing) rest = rest.slice(0, -1).trim();
    if (++count > 128 || !selfClosing && stack.length >= 16) return bad('요소 수나 깊이가 제한을 넘음');
    const attrs = [...rest.matchAll(/([A-Za-z][\w:-]*)\s*=\s*"([^"]*)"/g)];
    if (rest.replace(/([A-Za-z][\w:-]*)\s*=\s*"([^"]*)"/g, '').trim()) return bad('속성 값은 큰따옴표로 감쌈');
    const seen = new Set();
    for (const [, name, value] of attrs) {
      if (!SVG_ATTRS[tag]?.has(name) || seen.has(name)) return bad(`허용되지 않은 속성: ${name}`);
      seen.add(name);
      if (!safeAttribute(name, value)) return bad(`안전하지 않은 ${name} 값`);
      if (tag === 'svg' && name === 'viewBox') rootViewBox = value;
    }
    if (tag === 'svg' && !seen.has('viewBox')) return bad('viewBox가 필요함');
    if (!selfClosing) stack.push(tag);
  }
  if (at !== source.length || stack.length || root !== 'svg' || !rootViewBox) return bad('닫히지 않았거나 viewBox가 없는 그림');
  const [, , width, height] = rootViewBox.trim().split(/[\s,]+/).map(Number);
  return Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0 && width <= 2000 && height <= 2000
    ? null : bad('viewBox 크기가 맞지 않음');
}

function safeAttribute(name, value) {
  if (name === 'xmlns') return value === 'http://www.w3.org/2000/svg';
  if (name === 'viewBox') return /^-?\d+(?:\.\d+)?[ ,]+-?\d+(?:\.\d+)?[ ,]+\d+(?:\.\d+)?[ ,]+\d+(?:\.\d+)?$/.test(value);
  if (['width', 'height', 'r', 'rx', 'ry', 'stroke-width', 'font-size'].includes(name)) return NUMBER.test(value) && Number(value) > 0 && Number(value) <= 2000;
  if (['x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy'].includes(name)) return NUMBER.test(value) && Math.abs(Number(value)) <= 2000;
  if (name === 'opacity') return NUMBER.test(value) && Number(value) >= 0 && Number(value) <= 1;
  if (name === 'points') return /^[0-9.,+\-\s]+$/.test(value);
  if (name === 'd') return /^[MmLlHhVvCcSsQqTtAaZz0-9.,+\-\s]+$/.test(value);
  if (name === 'stroke-dasharray') return /^[0-9.,\s]+$/.test(value);
  if (name === 'fill' || name === 'stroke') return /^(?:none|currentColor|transparent|#[\da-f]{3,8}|[a-z]{1,20})$/i.test(value);
  if (name === 'stroke-linecap') return /^(?:butt|round|square)$/.test(value);
  if (name === 'stroke-linejoin') return /^(?:miter|round|bevel)$/.test(value);
  if (name === 'font-family') return /^(?:sans-serif|serif|monospace)$/.test(value);
  if (name === 'font-weight') return /^(?:normal|bold|[1-9]00)$/.test(value);
  if (name === 'text-anchor') return /^(?:start|middle|end)$/.test(value);
  if (name === 'dominant-baseline') return /^(?:auto|middle|central|hanging|alphabetic)$/.test(value);
  return false;
}

export function validateFigure(figure) {
  const errors = [];
  const bad = (message) => errors.push(message);
  if (!figure || !FIGURES.has(figure.type)) return [`그림 종류를 알 수 없음: ${figure?.type ?? ''}`];
  if (typeof figure.alt !== 'string' || !/[가-힣]/.test(figure.alt)) bad('그림의 한국어 설명이 없음');
  if (CHARTS.has(figure.type)) {
    const data = figure.values ?? [];
    if (data.length < 2 || data.length > 8) bad('그래프 값은 2~8개');
    const maxLabel = ['band', 'pie'].includes(figure.type) ? 16 : 6;
    if (data.some(({ label, value }) => !label || [...label].length > maxLabel || !Number.isFinite(value) || value < 0 || value > 1000000)) bad('그래프 이름이나 값이 맞지 않음');
    if (new Set(data.map(({ label }) => label)).size !== data.length) bad('그래프 이름이 겹침');
    if (['band', 'pie'].includes(figure.type) && (data.some(({ value }) => value <= 0 || !Number.isInteger(value)) || data.reduce((n, x) => n + x.value, 0) !== 100)) bad(`${figure.type === 'band' ? '띠' : '원'}그래프의 백분율 합은 100이어야 함`);
  } else if (figure.type === 'dot') {
    if (figure.values.length < 2 || figure.values.length > 30 || figure.values.some((n) => !Number.isInteger(n) || n < 0 || n > 100)) bad('점도표 값은 0~100의 정수 2~30개');
  } else if (figure.type === 'grid') {
    const { columns, rows } = figure;
    if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns < 2 || rows < 2 || columns > 15 || rows > 15) bad('모눈 크기는 가로·세로 2~15칸');
    else {
      if (figure.unknown.length) bad(`모눈 설정을 알 수 없음: ${figure.unknown.join(', ')}`);
      if (!figure.polygons.length) bad('모눈에 도형이 없음');
      for (const ring of figure.polygons) {
        const error = ringError(ring, columns, rows);
        if (error) bad(`모눈 도형: ${error}`);
      }
      if (new Set(figure.labels.map(({ label }) => label)).size !== figure.labels.length) bad('모눈 꼭짓점 이름표가 겹침');
      for (const { label, point } of figure.labels) if (!label || [...label].length > 3 || !inBounds(point, columns, rows)) bad('모눈 꼭짓점 이름표 좌표가 맞지 않음');
      for (const axis of figure.axes) if (axis.length !== 2 || axis.some((point) => !inBounds(point, columns, rows)) || samePoint(...axis)) bad('대칭축 좌표가 맞지 않음');
    }
  } else if (figure.type === 'ruler') {
    if (!Number.isInteger(figure.mm) || figure.mm < 1 || figure.mm > 150) bad('자는 1~150mm의 정수 길이');
  } else if (figure.type === 'protractor') {
    if (!Number.isInteger(figure.angle) || figure.angle < 1 || figure.angle > 179) bad('각도는 1~179도 정수');
  } else if (figure.type === 'svg') {
    const error = svgSourceError(figure.source);
    if (error) bad(error);
  }
  return errors;
}

export function validateDraw(question) {
  const errors = [];
  const { columns, rows } = question.grid ?? {};
  if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns < 2 || rows < 2 || columns > 15 || rows > 15) errors.push('그리기 모눈은 가로·세로 2~15칸');
  else {
    if (!question.given?.every((ring) => !ringError(ring, columns, rows))) errors.push('주어진 도형의 꼭짓점이나 변이 맞지 않음');
    if (ringError(question.answer, columns, rows)) errors.push(`정답 도형: ${ringError(question.answer, columns, rows)}`);
  }
  if (!/[가-힣]/.test(question.alt ?? '')) errors.push('그리기 모눈의 한국어 설명이 없음');
  return errors;
}

const niceStep = (max, ticks = 5) => {
  const raw = max / ticks;
  const power = 10 ** Math.floor(Math.log10(raw || 1));
  const scale = raw / power;
  return (scale <= 1 ? 1 : scale <= 2 ? 2 : scale <= 5 ? 5 : 10) * power;
};
const pairText = (x, y, text, attrs = '') => `<text x="${fmt(x)}" y="${fmt(y)}" ${attrs}>${esc(text)}</text>`;

function chartSvg(figure) {
  const W = 480;
  const H = 210;
  const left = 42;
  const top = 16;
  const right = 18;
  const bottom = 64;
  const pw = W - left - right;
  const ph = H - top - bottom;
  const values = figure.values;
  const max = Math.max(...values.map((x) => x.value));
  const step = niceStep(max || 1);
  const high = Math.ceil(max / step) * step || step;
  const grid = Array.from({ length: Math.round(high / step) + 1 }, (_, i) => {
    const y = top + ph - (i * step / high) * ph;
    return `<line x1="${left}" y1="${fmt(y)}" x2="${W - right}" y2="${fmt(y)}" stroke="#cbd5e1"/><text x="${left - 7}" y="${fmt(y + 4)}" text-anchor="end" font-size="12" fill="#475569">${fmt(i * step)}</text>`;
  }).join('');
  const stepX = pw / values.length;
  const bars = values.map(({ label, value }, i) => {
    const x = left + stepX * (i + 0.5);
    const y = top + ph - (value / high) * ph;
    const labelText = pairText(x, H - 15, label, 'text-anchor="middle" font-size="12" fill="#334155"');
    // 맨 위에 닿는 값은 점·막대와 겹치지 않게 아래(막대는 안쪽 흰 글씨)에 씁니다.
    const above = y - 5 >= top + 12;
    const valueText = pairText(x, above ? y - 5 : y + 17, fmt(value), `text-anchor="middle" font-size="12" fill="${above || figure.type !== 'bar' ? '#1e3a8a' : '#fff'}"`);
    return figure.type === 'bar'
      ? `<rect x="${fmt(x - stepX * 0.28)}" y="${fmt(y)}" width="${fmt(stepX * 0.56)}" height="${fmt(top + ph - y)}" fill="#3b82f6"/>${valueText}${labelText}`
      : `${labelText}<circle cx="${fmt(x)}" cy="${fmt(y)}" r="5" fill="#b45309"/>${valueText}`;
  }).join('');
  const line = figure.type === 'line' ? `<polyline points="${values.map(({ value }, i) => `${fmt(left + stepX * (i + 0.5))},${fmt(top + ph - value / high * ph)}`).join(' ')}" fill="none" stroke="#b45309" stroke-width="3"/>` : '';
  return svg(W, H, `${grid}${line}${bars}<line x1="${left}" y1="${top + ph}" x2="${W - right}" y2="${top + ph}" stroke="#334155"/>`);
}

function bandSvg(figure) {
  const W = 480;
  const H = 110 + Math.ceil(figure.values.length / 2) * 22;
  const x0 = 20;
  const y0 = 26;
  const width = W - 40;
  const height = 52;
  const colors = ['#2563eb', '#0f766e', '#c2410c', '#7c3aed', '#a16207', '#be185d', '#475569', '#15803d'];
  let x = x0;
  const bands = figure.values.map(({ label, value }, i) => {
    const w = width * value / 100;
    const block = `<rect x="${fmt(x)}" y="${y0}" width="${fmt(w)}" height="${height}" fill="${colors[i]}"/>${w > 30 ? `<text x="${fmt(x + w / 2)}" y="${y0 + 23}" text-anchor="middle" font-size="13" fill="#fff">${value}%</text>` : ''}${pairText(x + w / 2, y0 + 43, w > 62 ? label : '', 'text-anchor="middle" font-size="11" fill="#fff"')}`;
    x += w;
    const legendY = 96 + Math.floor(i / 2) * 22;
    const legendX = x0 + (i % 2) * 220;
    return `${block}<rect x="${legendX}" y="${legendY}" width="9" height="9" fill="${colors[i]}"/>${pairText(legendX + 14, legendY + 9, `${label} ${value}%`, 'font-size="11" fill="#334155"')}`;
  }).join('');
  return svg(W, H, `${bands}<text x="${x0}" y="14" font-size="11" fill="#475569">0%</text><text x="${W - x0}" y="14" text-anchor="end" font-size="11" fill="#475569">100%</text>`);
}

function pieSvg(figure) {
  const W = 470;
  const H = Math.max(180, 42 + figure.values.length * 23);
  const cx = 105;
  const cy = H / 2;
  const radius = Math.min(82, (H - 30) / 2);
  const colors = ['#2563eb', '#0f766e', '#c2410c', '#7c3aed', '#a16207', '#be185d', '#475569', '#15803d'];
  let angle = -90;
  const slices = figure.values.map(({ value }, i) => {
    const next = angle + value / 100 * 360;
    const point = (degree) => [cx + radius * Math.cos(degree * Math.PI / 180), cy + radius * Math.sin(degree * Math.PI / 180)];
    const [sx, sy] = point(angle);
    const [ex, ey] = point(next);
    const large = next - angle > 180 ? 1 : 0;
    const path = `<path d="M ${cx} ${cy} L ${fmt(sx)} ${fmt(sy)} A ${radius} ${radius} 0 ${large} 1 ${fmt(ex)} ${fmt(ey)} Z" fill="${colors[i]}" stroke="#fff" stroke-width="1.5"/>`;
    angle = next;
    return path;
  }).join('');
  const legend = figure.values.map(({ label, value }, i) => `<rect x="205" y="${28 + i * 23}" width="10" height="10" fill="${colors[i]}"/>${pairText(222, 37 + i * 23, `${label} ${value}%`, 'font-size="12" fill="#334155"')}`).join('');
  return svg(W, H, `${slices}${legend}`);
}

function dotSvg(figure) {
  const W = 480;
  const H = 170;
  const left = 34;
  const right = W - 18;
  const top = 16;
  const axisY = 140;
  const max = Math.max(...figure.values);
  const step = niceStep(max || 1);
  const high = Math.ceil(max / step) * step || step;
  let body = '';
  for (let tick = 0; tick <= high; tick += step) {
    const x = left + tick / high * (right - left);
    body += `<line x1="${fmt(x)}" y1="${axisY}" x2="${fmt(x)}" y2="${axisY + 6}" stroke="#334155"/>${pairText(x, axisY + 24, fmt(tick), 'text-anchor="middle" font-size="12" fill="#334155"')}`;
  }
  const counts = new Map();
  for (const value of figure.values) {
    const stack = counts.get(value) ?? 0;
    const x = left + value / high * (right - left);
    const y = axisY - 8 - stack * 6;
    body += `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="3" fill="#0f766e"/>`;
    counts.set(value, stack + 1);
  }
  return svg(W, H, `${body}<line x1="${left}" y1="${axisY}" x2="${right}" y2="${axisY}" stroke="#334155"/><text x="${left}" y="${top + 7}" font-size="12" fill="#475569">자료 ${figure.values.length}개</text>`);
}

function gridSvg(grid, shapes = [], { labels = [], axes = [], draft = [], closed = false, answer = null } = {}) {
  const unit = 32;
  const pad = 24;
  const W = grid.columns * unit + pad * 2;
  const H = grid.rows * unit + pad * 2;
  const xy = ([x, y]) => [pad + x * unit, pad + (grid.rows - y) * unit];
  let body = '';
  for (let x = 0; x <= grid.columns; x++) {
    const at = pad + x * unit;
    body += `<line x1="${at}" y1="${pad}" x2="${at}" y2="${H - pad}" stroke="#cbd5e1" stroke-width="1"/>`;
  }
  for (let y = 0; y <= grid.rows; y++) {
    const at = pad + y * unit;
    body += `<line x1="${pad}" y1="${at}" x2="${W - pad}" y2="${at}" stroke="#cbd5e1" stroke-width="1"/>`;
  }
  for (const axis of axes) {
    const [a, b] = axis.map(xy);
    body += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#c2410c" stroke-width="2" stroke-dasharray="5 4"/>`;
  }
  const drawShape = (ring, color, fill) => {
    const coords = ring.map(xy);
    const list = coords.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');
    body += `<polygon points="${list}" fill="${fill}" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>`;
    for (const [x, y] of coords) body += `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="3" fill="${color}"/>`;
  };
  shapes.forEach((ring, i) => drawShape(ring, ['#2563eb', '#0f766e', '#7c3aed'][i % 3], ['#dbeafe', '#ccfbf1', '#ede9fe'][i % 3]));
  if (answer) drawShape(answer, '#15803d', '#dcfce7');
  for (const { label, point } of labels) {
    const [x, y] = xy(point);
    body += `<text x="${x + 6}" y="${y - 6}" font-size="12" font-weight="bold" fill="#111827">${esc(label)}</text>`;
  }
  if (draft.length) {
    const coords = draft.map(xy);
    const list = coords.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');
    body += closed ? `<polygon points="${list}" fill="#fef3c7" stroke="#b45309" stroke-width="2.5" stroke-linejoin="round"/>`
      : `<polyline points="${list}" fill="none" stroke="#b45309" stroke-width="2.5" stroke-linejoin="round"/>`;
    for (const [x, y] of coords) body += `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="4" fill="#b45309"/>`;
  }
  return svg(W, H, body);
}

function rulerSvg(figure) {
  const maxMm = Math.max(50, Math.ceil(figure.mm / 50) * 50);
  const pad = 8;
  const width = maxMm + pad * 2;
  const height = 30;
  const x0 = pad;
  const rulerY = 12;
  let marks = `<rect x="${x0}" y="${rulerY}" width="${maxMm}" height="13" fill="#fff7ed" stroke="#9a3412" stroke-width=".4"/>`;
  for (let mm = 0; mm <= maxMm; mm++) {
    const x = x0 + mm;
    const major = mm % 10 === 0;
    const middle = mm % 5 === 0;
    marks += `<line x1="${x}" y1="${rulerY}" x2="${x}" y2="${rulerY + (major ? 10 : middle ? 7 : 4)}" stroke="#7c2d12" stroke-width=".25"/>`;
    if (major) marks += `<text x="${x}" y="${rulerY - 2}" text-anchor="middle" font-size="3" fill="#431407">${mm / 10}</text>`;
  }
  const end = x0 + figure.mm;
  const object = `<line x1="${x0}" y1="27" x2="${end}" y2="27" stroke="#2563eb" stroke-width="2"/><circle cx="${x0}" cy="27" r="1" fill="#1d4ed8"/><circle cx="${end}" cy="27" r="1" fill="#1d4ed8"/>`;
  return svg(width, height, `${marks}${object}`, 'mm');
}

function protractorSvg(figure) {
  const W = 240;
  const H = 142;
  const cx = 120;
  const cy = 116;
  const radius = 98;
  let body = `<path d="M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}" fill="#eff6ff" stroke="#1e3a8a" stroke-width="1.5"/><line x1="${cx - radius}" y1="${cy}" x2="${cx + radius}" y2="${cy}" stroke="#1e3a8a" stroke-width="1.5"/>`;
  for (let degree = 0; degree <= 180; degree++) {
    const rad = degree * Math.PI / 180;
    const length = degree % 10 === 0 ? 12 : degree % 5 === 0 ? 8 : 4;
    const x1 = cx + (radius - length) * Math.cos(rad);
    const y1 = cy - (radius - length) * Math.sin(rad);
    const x2 = cx + radius * Math.cos(rad);
    const y2 = cy - radius * Math.sin(rad);
    body += `<line x1="${fmt(x1)}" y1="${fmt(y1)}" x2="${fmt(x2)}" y2="${fmt(y2)}" stroke="#1e3a8a" stroke-width=".7"/>`;
    if (degree % 10 === 0) {
      const tx = cx + (radius - 20) * Math.cos(rad);
      const ty = cy - (radius - 20) * Math.sin(rad) + 3;
      body += `<text x="${fmt(tx)}" y="${fmt(ty)}" text-anchor="middle" font-size="7" fill="#1e3a8a">${degree}</text>`;
    }
  }
  const a = figure.angle * Math.PI / 180;
  body += `<line x1="${cx}" y1="${cy}" x2="${cx + radius * Math.cos(a)}" y2="${cy - radius * Math.sin(a)}" stroke="#c2410c" stroke-width="2.5"/><circle cx="${cx}" cy="${cy}" r="2.5" fill="#c2410c"/>`;
  return svg(W, H, body);
}

export function figureSvg(figure) {
  const errors = validateFigure(figure);
  if (errors.length) throw new Error(errors.join(', '));
  if (CHARTS.has(figure.type)) return figure.type === 'band' ? bandSvg(figure) : figure.type === 'pie' ? pieSvg(figure) : chartSvg(figure);
  if (figure.type === 'dot') return dotSvg(figure);
  if (figure.type === 'grid') return gridSvg(figure, figure.polygons, { labels: figure.labels, axes: figure.axes });
  if (figure.type === 'ruler') return rulerSvg(figure);
  if (figure.type === 'protractor') return protractorSvg(figure);
  const root = figure.source.slice(0, figure.source.indexOf('>') + 1);
  const source = /\sxmlns="/.test(root) ? figure.source : figure.source.replace(/^<svg(?=\s|>)/, '<svg xmlns="http://www.w3.org/2000/svg"');
  return source;
}

export function drawSvg(question, { draft = [], closed = false, reveal = false } = {}) {
  const errors = validateDraw(question);
  if (errors.length) throw new Error(errors.join(', '));
  return gridSvg(question.grid, question.given, { draft, closed, answer: reveal ? question.answer : null });
}

export const svgUrl = (source) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
export const figureUrl = (figure) => svgUrl(figureSvg(figure));
