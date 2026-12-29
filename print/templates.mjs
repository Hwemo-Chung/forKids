import { RUBY, HAN, SUBJECTS } from '../scripts/lib.mjs';
import { jamoParts, numbersAt } from '../web/src/strokes.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ja = (s) => `<span lang="ja">${esc(s).replace(RUBY, '<ruby>$1<rt>$2</rt></ruby>')}</span>`;
const plain = (s) => s.replace(RUBY, '$1');
const reading = (s) => s.replace(RUBY, '$2');
const subjectOf = (u) => SUBJECTS.find((s) => s.id === u.subject);
const vars = (s) => `style="--c:${s.color};--soft:${s.soft}"`;
const lines = (rows) => `<div class="lines" style="--rows:${rows}">${'<i></i>'.repeat(rows)}</div>`;
// 손으로 쓰면 한 줄에 스물다섯 자쯤 들어갑니다.
const rowsFor = (model) => Math.min(4, Math.max(2, Math.ceil(model.length / 25)));
const grid = (cells, rows) => {
  const list = [...cells];
  return `<div class="grid">${Array.from({ length: rows * 15 }, (_, i) => `<span>${esc(list[i] ?? ' ')}</span>`).join('')}</div>`;
};

const strokeSvg = (paths, size) => `<svg viewBox="0 0 109 109">${paths.map((d) => `<path d="${d}"/>`).join('')}${numbersAt(paths, size)
  .map(([x, y], i) => `<text x="${x}" y="${y + size * 0.36}">${i + 1}</text>`).join('')}</svg>`;

function sheet(u, page, body) {
  const s = subjectOf(u);
  return `<section class="sheet" data-id="${u.id} p${page}" ${vars(s)}>
<div class="head"><b>${s.ko} ${u.week}주</b><span>공부한 날: ____월 ____일　이름: ______________</span></div>
${body}
<div class="foot"><span>${esc(u.title)}</span><span>${page}/3</span></div></section>`;
}

export function unitSheets(u, strokes) {
  const long = u.text.join('').length > 230;
  const kanji = [...new Set(u.terms.map((t) => plain(t.ja)).concat(u.ja.map(plain)).join(''))].filter((c) => HAN.test(c) && strokes[c]).slice(0, 4);
  const p1 = `<h1>${esc(u.title)}</h1><p class="sub">${ja(u.titleJa)}</p><div class="goal">${esc(u.goal)}</div>
<h2>읽기: 소리 내어 세 번 읽고 ○를 색칠해요 ○ ○ ○</h2><div class="passage${long ? ' long' : ''}">${u.text.map((t) => `<p>${esc(t)}</p>`).join('')}</div>
<h2>낱말: 한국어와 일본어</h2><table>${u.terms.map((t) => `<tr><td>${esc(t.word)}</td><td style="font-size:13pt">${ja(t.ja)}</td><td>${esc(t.meaning)}</td></tr>`).join('')}</table>`;
  const p2 = `<h2>읽고 답하기</h2>${u.read.map((q, i) => `<p class="q">${i + 1}. ${esc(q.q)}</p>${lines(2)}`).join('')}
<h2>써 보기</h2>${u.write.map((w, i) => `<p class="q">${i + 1}. ${esc(w.prompt.replace(/___/g, '________'))}</p>${lines(rowsFor(w.model))}`).join('')}
<h2>받아쓰기: 어른이 불러 주는 문장을 써요</h2>${u.dict.map(() => grid('', 2)).join('')}`;
  const p3 = `<h2>퀴즈</h2>${u.quiz.map((q, i) => `<p class="q">${i + 1}. ${esc(q.q.replace(/___/g, '(　　　　　　)'))}${q.type !== 'short' ? '' : '　답: ______________'}</p>${q.type === 'choice' ? `<div class="opts">${q.options.map((o, j) => `<span>${'①②③④'[j]} ${esc(o)}</span>`).join('')}</div>` : ''}`).join('')}
${kanji.length ? `<h2>한자 따라 쓰기 <span lang="ja">かん字の練習</span></h2>${kanji.map((c) => `<div class="kanji-row">${strokeSvg(strokes[c], 7)}<div class="cells">${[c, c, c, '', '', '', '', ''].map((x) => `<span>${x}</span>`).join('')}</div></div>`).join('')}` : ''}
<h2>일본어 읽고 옮겨 쓰기</h2><div class="jp">${u.ja.map((t) => `<p>${ja(t)}</p>`).join('')}</div>${lines(reading(u.ja.join('')).length > 45 ? 3 : 2)}`;
  return sheet(u, 1, p1) + sheet(u, 2, p2) + sheet(u, 3, p3);
}

export function answerKey(u) {
  const s = subjectOf(u);
  return `<div class="key" ${vars(s)}><h3>${s.ko} ${u.week}주 · ${esc(u.title)}</h3>
${u.read.map((q, i) => `<p><b>읽기 ${i + 1}.</b> ${esc(q.a)} <small>(${esc(q.why)})</small></p>`).join('')}
${u.write.map((w, i) => `<p><b>쓰기 ${i + 1} 예시.</b> ${esc(w.model)}</p>`).join('')}
<p><b>받아쓰기로 불러 줄 문장.</b> ${u.dict.map((d, i) => `(${i + 1}) ${esc(d)}`).join('　')}</p>
${u.quiz.map((q, i) => `<p><b>퀴즈 ${i + 1}.</b> ${q.type === 'choice' ? `${'①②③④'[q.options.indexOf(q.answer)]} ` : ''}${esc(q.answer ?? q.answers.join(' / '))} <small>(${esc(q.why)})</small></p>`).join('')}</div>`;
}

export function cover(title, subtitle, color) {
  return `<section class="sheet cover" data-id="cover" style="--c:${color}"><h1>${esc(title)}</h1><p>${esc(subtitle)}</p><div class="name">이름:</div></section>`;
}

const jamo = (c) => {
  const paths = jamoParts(c);
  return `<figure>${strokeSvg(paths, 10)}<figcaption>${c} ${paths.length}획</figcaption></figure>`;
};

export function hangulSheet(l, i) {
  const page = (body, label) => `<section class="sheet" data-id="${l.id} ${label}" style="--c:#155e75;--soft:#e6f4f8"><div class="head"><b>한글 기초 ${i + 1}</b><span>공부한 날: ____월 ____일　이름: ______________</span></div>
<h1>${esc(l.title)}</h1><div class="goal">${esc(l.tip)}</div>${body}
<div class="foot"><span>${esc(l.title)}</span><span>${label}</span></div></section>`;
  const letters = l.letters.length ? page(`<h2>획순 보기</h2><div class="letters">${l.letters.map(jamo).join('')}</div>
<h2>글자 따라 쓰기</h2>${[0, 1, 2].map(() => grid(l.letters.join(''), 1)).join('')}<h2>혼자 써 보기</h2>${grid('', 4)}`, '글자') : '';
  return letters + page(`<h2>낱말 따라 쓰기</h2>${l.words.map(([ko, jp]) => `<p class="q">${esc(ko)}　${ja(jp)}</p>${grid(`${ko} ${ko}`, 1)}`).join('')}
<h2>문장 읽고 쓰기</h2>${l.sentences.map((t) => `<p class="q">${esc(t)}</p>${grid(t, 1)}`).join('')}`, '낱말');
}
