import { RUBY, HAN, SUBJECTS, shuffle, kanjiGrade } from '../scripts/lib.mjs';
import { jamoParts, numbersAt } from '../web/src/strokes.js';
import { bare } from '../web/src/text.js';
import { drawSvg, figureSvg, svgUrl } from '../web/src/figures.js';
import { newLetters } from '../scripts/letters.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ja = (s) => `<span lang="ja">${esc(s).replace(RUBY, '<ruby>$1<rt>$2</rt></ruby>')}</span>`;
const plain = (s) => s.replace(RUBY, '$1');
const reading = (s) => s.replace(RUBY, '$2');
const subjectOf = (u) => SUBJECTS.find((s) => s.id === u.subject);
const figureImage = (source, alt, kind = '') => `<figure class="lesson-figure ${kind}"><img src="${esc(svgUrl(source))}" alt="${esc(alt)}"></figure>`;
const figure = (f) => figureImage(figureSvg(f), f.alt, f.type);
const drawFigure = (q, answer) => figureImage(drawSvg(q, { reveal: answer }), q.alt, 'draw-grid');
const quizAnswer = (q) => q.type === 'order' ? q.answer.join(' → ') : q.type === 'draw' ? q.answer.map(([x, y]) => `${x},${y}`).join(' → ') : q.answer ?? q.answers.join(' / ');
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
  return `<section class="sheet grade${s.grade}" data-id="${u.id} p${page}" ${vars(s)}>
<div class="head"><b>${s.grade}학년 ${s.ko} ${u.week}주</b><span>공부한 날: ____월 ____일　이름: ______________</span></div>
${body}
<div class="foot"><span>${esc(u.title)}</span><span>${page}/3</span></div></section>`;
}

const jamo = (c) => {
  const paths = jamoParts(c);
  return `<figure>${strokeSvg(paths, 10)}<figcaption>${c} ${paths.length}획</figcaption></figure>`;
};
// 1학년은 이번 주에 배우는 글자의 획순을 보고(1쪽) 낱말을 따라 씁니다(3쪽).
const letterBox = (list) => (list.length ? `<h2>이번 주 글자</h2><div class="letters${list.length > 6 ? ' many' : ''}">${list.map(jamo).join('')}</div>` : '');
const tracing = (u) => `<h2>낱말 따라 쓰기</h2>${u.terms.map((t) => grid(`${t.word} ${t.word}`, 1)).join('')}`;

export function unitSheets(u, strokes) {
  const letters = u.text.join('').length;
  const first = subjectOf(u).grade === 1;
  const newOnes = /^g1-(korean|writing)$/.test(u.subject) ? newLetters(u.week) : [];
  const size = first ? (newOnes.length || u.text.join('').length < 101 ? ' first' : ' second') : letters > 430 ? ' longest' : letters > 230 ? ' long' : '';
  // 따라 쓰는 한자는 일본 학교 배당표에서 그 학년까지 배우는 것만 고릅니다.
  const kanji = [...new Set(u.terms.map((t) => plain(t.ja)).concat(u.ja.map(plain)).join(''))].filter((c) => HAN.test(c) && strokes[c] && kanjiGrade(c) <= subjectOf(u).grade).slice(0, first ? 2 : 4);
  const p1 = `<h1>${esc(u.title)}</h1><p class="sub">${ja(u.titleJa)}</p><div class="goal">${esc(u.goal)}</div>
<h2>읽기: 소리 내어 세 번 읽고 ○를 색칠해요 ○ ○ ○</h2><div class="passage${size}">${u.text.map((t) => `<p>${esc(t)}</p>`).join('')}</div>
${(u.figures ?? []).map(figure).join('')}
<h2>낱말: 한국어와 일본어</h2><table>${u.terms.map((t) => `<tr><td>${esc(t.word)}</td><td style="font-size:13pt">${ja(t.ja)}</td><td>${esc(t.meaning)}</td></tr>`).join('')}</table>${letterBox(newOnes)}`;
  const p2 = `<h2>읽고 답하기</h2>${u.read.map((q, i) => `<p class="q">${i + 1}. ${esc(q.q)}</p>${lines(2)}`).join('')}
<h2>써 보기</h2>${u.write.map((w, i) => `<p class="q">${i + 1}. ${esc(w.prompt.replace(/___/g, '________'))}</p>${lines(rowsFor(w.model))}`).join('')}
<h2>받아쓰기: 어른이 불러 주는 문장을 써요</h2>${u.dict.map(() => grid('', 2)).join('')}`;
  const p3 = `<h2>퀴즈</h2>${u.quiz.map((q, i) => `<p class="q">${i + 1}. ${esc(q.q.replace(/___/g, '(　　　　　　)'))}${q.type === 'short' ? '　답: ______________' : ''}</p>
${q.figure ? figure(q.figure) : ''}${q.type === 'choice' ? `<div class="opts">${q.options.map((o, j) => `<span>${'①②③④'[j]} ${esc(o)}</span>`).join('')}</div>` : ''}
${q.type === 'order' ? `<ol class="order-list">${shuffle(q.items, `${u.id}${q.q}`).map((item) => `<li><i></i>${esc(item)}</li>`).join('')}</ol>` : ''}${q.type === 'draw' ? drawFigure(q, false) : ''}`).join('')}
${first ? tracing(u) : ''}
${kanji.length ? `<h2>한자 따라 쓰기 <span lang="ja">かん字の練習</span></h2>${kanji.map((c) => `<div class="kanji-row">${strokeSvg(strokes[c], 7)}<div class="cells">${[c, c, c, '', '', '', '', ''].map((x) => `<span>${x}</span>`).join('')}</div></div>`).join('')}` : ''}
<h2>일본어 읽고 옮겨 쓰기</h2><div class="jp">${u.ja.map((t) => `<p>${ja(t)}</p>`).join('')}</div>${lines(reading(u.ja.join('')).length > 45 ? 3 : 2)}`;
  return sheet(u, 1, p1) + sheet(u, 2, p2) + sheet(u, 3, p3);
}

export function answerKey(u) {
  const s = subjectOf(u);
  return `<div class="key" ${vars(s)}><h3>${s.grade}학년 ${s.ko} ${u.week}주 · ${esc(u.title)}</h3>
${(u.figures ?? []).map(figure).join('')}
${u.read.map((q, i) => `<p><b>읽기 ${i + 1}.</b> ${esc(q.a)} <small>(${esc(q.why)})</small></p>`).join('')}
${u.write.map((w, i) => `<p><b>쓰기 ${i + 1} 예시.</b> ${esc(w.model)}</p>`).join('')}
<p><b>받아쓰기로 불러 줄 문장.</b> ${u.dict.map((d, i) => `(${i + 1}) ${esc(d)}`).join('　')}</p>
${u.quiz.map((q, i) => `<p><b>퀴즈 ${i + 1}.</b> ${q.type === 'choice' ? `${'①②③④'[q.options.indexOf(q.answer)]} ` : ''}${esc(quizAnswer(q))} <small>(${esc(q.why)})</small></p>
${q.figure ? figure(q.figure) : ''}${q.type === 'draw' ? drawFigure(q, true) : ''}`).join('')}</div>`;
}

export function cover(title, subtitle, color) {
  return `<section class="sheet cover" data-id="cover" style="--c:${color}"><h1>${esc(title)}</h1><p>${esc(subtitle)}</p><div class="name">이름:</div></section>`;
}

// 앞쪽은 획순과 읽기를 보며 쓰는 쪽, 뒤쪽은 가리고 푸는 쪽입니다.
export function kanjiSheets(step, grade, strokes) {
  const box = (label, body) => `<section class="sheet" data-id="${step.id} ${label}" style="--c:#7c2d12;--soft:#fdf0e6"><div class="head"><b>${grade}학년 한자 ${Number(step.id.split('-')[1])}</b><span>공부한 날: ____월 ____일　이름: ______________</span></div>
<h1>${esc(step.title)}</h1>${body}<div class="foot"><span>${esc(step.title)}</span><span>${label}</span></div></section>`;
  const lines2 = step.kanji.map((k) => `<div class="kanji-line">${strokeSvg(strokes[k.c], 7)}<div class="info"><b>${esc(k.ko)}</b><span lang="ja">${esc([k.on, k.kun].filter((x) => x !== '-').join('　'))}</span><span>${k.words.map(ja).join('　')}</span></div><div class="cells">${[k.c, k.c, '', '', ''].map((x) => `<span>${x}</span>`).join('')}</div></div>`).join('');
  const words = step.kanji.flatMap((k, i) => [[i, k.words[0]], [i + 5, k.words[1]]]).sort((a, b) => (a[0] * 7) % 11 - (b[0] * 7) % 11).map(([, w]) => w);
  return box('쓰기', lines2) + box('확인', `<h2>읽는 법을 히라가나로 쓰세요</h2><div class="recall">${words.map((w) => `<span lang="ja">${esc(plain(w))}</span><i></i>`).join('')}</div>
<h2>□에 들어갈 한자를 쓰세요</h2><div class="recall fill">${step.kanji.map((k) => `<span><span lang="ja">${esc(plain(k.words[0]).replaceAll(k.c, '□'))}</span> <small lang="ja">${esc(reading(k.words[0]))}</small> <small>${esc(k.ko)}</small></span><b></b>`).join('')}</div>
<h2>소리 내어 읽고 옮겨 쓰세요</h2>${step.ja.map(([line]) => `<div class="jp"><p>${ja(line)}</p></div>${lines(1)}`).join('')}`);
}

const HANGUL = { name: '한글 기초', lang: 'ko', gloss: ja, paths: jamoParts };
export const kanaBook = (strokes) => ({ name: '가나 기초', lang: 'ja', gloss: esc, paths: (c) => strokes[c] });
export function hangulSheet(l, i, { name, lang, gloss, paths } = HANGUL) {
  const figure = (c) => `<figure>${strokeSvg(paths(c), 10)}<figcaption>${c} ${paths(c).length}획</figcaption></figure>`;
  const page = (body, label) => `<section class="sheet" data-id="${l.id} ${label}" style="--c:#155e75;--soft:#e6f4f8"><div class="head"><b>${name} ${i + 1}</b><span>공부한 날: ____월 ____일　이름: ______________</span></div>
<h1>${esc(l.title)}</h1><div class="goal">${esc(l.tip)}</div>${body}
<div class="foot"><span>${esc(l.title)}</span><span>${label}</span></div></section>`;
  const letters = l.letters.length ? page(`<h2>획순 보기</h2><div class="letters${l.letters.length > 12 ? ' many' : ''}">${l.letters.map(figure).join('')}</div>
<h2>글자 따라 쓰기</h2>${(l.letters.length > 15 ? [l.letters.slice(0, 15), l.letters.slice(15)] : [l.letters, l.letters, l.letters]).map((row) => grid(row.join(''), 1)).join('')}<h2>가리고 써 보기</h2>${grid('', l.letters.length > 15 ? 3 : 4)}`, '글자') : '';
  return letters + page(`<h2>낱말 따라 쓰기</h2><div class="${l.words.length > 6 ? 'tight' : ''}">${l.words.map(([ko, jp]) => `<p class="q"><span lang="${lang}">${esc(ko)}</span>　${gloss(jp)}</p>${grid(`${ko} ${ko}`, 1)}`).join('')}</div>
<h2>문장 읽고 쓰기</h2>${l.sentences.map((t) => `<p class="q" lang="${lang}">${esc(t)}</p>${grid(t, 1)}`).join('')}`, '낱말');
}

export function wordSheets(step, grade) {
  const num = Number(step.id.split('-')[1]);
  const box = (label, body) => `<section class="sheet" data-id="words-${step.id} ${label}" style="--c:#0f766e;--soft:#e6f7f5"><div class="head"><b>${grade}학년 낱말 ${num}</b><span>공부한 날: ____월 ____일　이름: ______________</span></div>
<h1>${esc(step.title)}</h1>${body}<div class="foot"><span>${esc(step.title)}</span><span>${label}</span></div></section>`;
  const rows = step.words.map((w) => `<tr><td>${esc(w.w)}</td><td class="ja-cell">${ja(w.ja)}</td><td><b>${esc(w.meaning)}</b><br><small>${esc(w.ex)}</small></td></tr>`).join('');
  const pairs = [];
  for (let i = 0; i < step.words.length; i += 2) {
    const a = bare(step.words[i].w);
    const b = bare(step.words[i + 1]?.w ?? '');
    pairs.push(b ? `${a}   ${b}` : a);
  }
  const recall = step.words.map((w, i) => `<div class="word-ask"><span>${i + 1}. ${esc(w.meaning)}</span><i></i></div>`).join('');
  return box('보기', `<table class="word-table"><thead><tr><th>낱말</th><th>일본어</th><th>뜻과 예문</th></tr></thead><tbody>${rows}</tbody></table>`)
    + box('확인', `<h2>뜻을 보고 알맞은 낱말을 쓰세요</h2><div class="word-recall">${recall}</div>
<h2>낱말 따라 쓰기</h2><div class="tight">${pairs.map((line) => grid(line, 1)).join('')}</div>`);
}

export function wordAnswerKey(step, grade) {
  const num = Number(step.id.split('-')[1]);
  return `<div class="key" style="--c:#0f766e;--soft:#e6f7f5"><h3>${grade}학년 낱말 ${num} · ${esc(step.title)}</h3>
<p>${step.words.map((w, i) => `<b>${i + 1}.</b> ${esc(w.w)} <small>(${esc(w.meaning)})</small>`).join('　')}</p></div>`;
}

export function spellingSheet(step, grade) {
  const num = Number(step.id.split('-')[1]);
  const dictRows = grade === 1 ? 1 : 2;
  const items = step.items.map((q, i) => `<p class="q">${i + 1}. ${esc(q.q.replace(/___/g, '(　　　　)'))}</p><div class="opts sp-opts">${q.options.map((o, j) => `<span>${'①②③④'[j]} ${esc(o)}</span>`).join('')}</div>`).join('');
  return `<section class="sheet spelling-sheet" data-id="spelling-${step.id}" style="--c:#6d28d9;--soft:#f3e8ff"><div class="head"><b>${grade}학년 맞춤법 ${num}</b><span>공부한 날: ____월 ____일　이름: ______________</span></div>
<h1>${esc(step.title)}</h1><div class="goal">${esc(step.rule.text)} <small>(${esc(step.rule.source)})</small></div>
<h2>골라 보기</h2>${items}
<h2>받아쓰기: 어른이 불러 주는 문장을 써요</h2>${step.dict.map(() => grid('', dictRows)).join('')}
<div class="foot"><span>${esc(step.title)}</span><span>${num}</span></div></section>`;
}

export function spellingAnswerKey(step, grade) {
  const num = Number(step.id.split('-')[1]);
  return `<div class="key" style="--c:#6d28d9;--soft:#f3e8ff"><h3>${grade}학년 맞춤법 ${num} · ${esc(step.title)}</h3>
${step.items.map((q, i) => `<p><b>${i + 1}.</b> ${'①②③④'[q.options.indexOf(q.answer)]} ${esc(q.answer)} <small>(${esc(q.why)})</small></p>`).join('')}
<p><b>받아쓰기로 불러 줄 문장.</b> ${step.dict.map((d, i) => `(${i + 1}) ${esc(d)}`).join('　')}</p></div>`;
}
