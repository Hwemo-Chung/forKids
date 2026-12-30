export function h(tag, props, ...children) {
  const svg = tag === 'svg' || tag === 'path' || tag === 'g' || tag === 'text';
  const el = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

const RUBY = /([\p{Script=Han}々]+)《([^》]*)》/gu;

export function ja(text) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(RUBY)) {
    out.push(text.slice(last, m.index), h('ruby', null, m[1], h('rt', null, m[2])));
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return h('span', { lang: 'ja' }, out);
}
export const reading = (text) => text.replace(RUBY, '$2');
export const kanjiOf = (texts) => [...new Set(texts.join('').replace(/《[^》]*》/g, '').match(/\p{Script=Han}/gu) ?? [])];

export const shuffled = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);

let hide = 0;
export function notify(message) {
  const box = document.getElementById('notice');
  box.textContent = message;
  clearTimeout(hide);
  hide = setTimeout(() => { box.textContent = ''; }, 8000);
}
