import { h, ja, reading, kanjiOf, sentences } from './ui.js';
import { state, save, unit as record, touchToday, stars } from './store.js';
import { speak, speakList, stop, setRate, rate } from './speech.js';
import { pad, strokeView } from './strokes.js';
import { question } from './quiz.js';

export const TABS = [['read', '읽기'], ['words', '낱말'], ['ask', '질문'], ['write', '쓰기'], ['dict', '받아쓰기'], ['quiz', '퀴즈'], ['kanji', '한자']];
const say = (text, lang) => h('button', { class: 'say', 'aria-label': '소리 듣기', onclick: () => speak(text, lang) }, '🔊');

function area(value, onInput, rows = 2) {
  const t = h('textarea', { rows, spellcheck: 'false' });
  t.value = value ?? '';
  t.addEventListener('input', () => { onInput(t.value); save(); touchToday(); });
  return t;
}
function reveal(label, ...content) {
  return h('details', null, h('summary', null, label), h('div', { class: 'model' }, content));
}

const views = {
  read(u, r) {
    const all = [];
    const paras = u.text.map((line) => h('p', { class: 'passage' }, sentences(line).map((s) => {
      const span = h('button', { class: 'sentence', onclick: () => speak(s) }, s);
      all.push([s, span]);
      return [span, ' '];
    })));
    const count = h('span', { class: 'count' }, `읽은 횟수 ${r.reads}`);
    const speed = h('select', { 'aria-label': '읽기 빠르기', onchange: (e) => setRate(Number(e.target.value)) },
      [[0.65, '천천히'], [0.85, '보통'], [1, '빠르게']].map(([v, l]) => h('option', { value: v, selected: v === rate }, l)));
    return [
      h('p', { class: 'hint' }, '문장을 누르면 읽어 줍니다. 듣고 나서 혼자 소리 내어 읽어 보세요.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: () => speakList(all.map((a) => a[0]), (i) => all.forEach((a, j) => a[1].classList.toggle('on', i === j))) }, '▶ 모두 듣기'),
        h('button', { class: 'btn ghost', onclick: () => { stop(); all.forEach((a) => a[1].classList.remove('on')); } }, '■ 멈춤'), speed),
      h('article', { class: 'card' }, paras),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { r.reads++; save(); touchToday(); count.textContent = `읽은 횟수 ${r.reads}`; } }, '소리 내어 읽었어요'), count),
      h('article', { class: 'card jp' }, h('h3', null, '日本語で読もう ', say(u.ja.map(reading).join(' '), 'ja-JP')), u.ja.map((l) => h('p', null, ja(l))),
        reveal('따라 쓰기', u.ja.map((l) => pad(reading(l).slice(0, 36), { cols: 12, lang: 'ja' })))),
    ];
  },
  words(u) {
    return [h('p', { class: 'hint' }, '카드를 누르면 뒤집힙니다.'), h('div', { class: 'cards' }, u.terms.map((t) => {
      const card = h('button', { class: 'flip', onclick: () => card.classList.toggle('turned') },
        h('span', { class: 'front' }, h('b', null, t.word)),
        h('span', { class: 'back' }, h('b', null, ja(t.ja)), h('small', null, t.meaning), t.extra ? h('small', { class: 'extra' }, t.extra) : null));
      return h('div', { class: 'flip-wrap' }, card, h('div', { class: 'row center' }, say(t.word), h('button', { class: 'say', onclick: () => speak(reading(t.ja), 'ja-JP') }, '🔊 日本語')));
    }))];
  },
  ask(u, r) {
    return u.read.map((q, i) => h('div', { class: 'card' },
      h('p', { class: 'q' }, `${i + 1}. ${q.q} `, say(q.q)),
      area(r.answers[i], (v) => { if (v.trim()) r.answers[i] = v; else delete r.answers[i]; }),
      reveal('모범 답과 비교하기', h('p', null, q.a), h('p', { class: 'hint' }, q.why))));
  },
  write(u, r) {
    return u.write.map((w, i) => {
      const grid = h('div', { class: 'manuscript', 'aria-hidden': 'true' });
      const draw = (v) => grid.replaceChildren(...[...v.padEnd(Math.max(40, Math.ceil(v.length / 10) * 10), ' ')].map((c) => h('span', null, c)));
      draw(r.writes[i] ?? '');
      return h('div', { class: 'card' }, h('p', { class: 'q' }, `${i + 1}. ${w.prompt} `, say(w.prompt.replaceAll('___', ' 무엇 '))),
        area(r.writes[i], (v) => { r.writes[i] = v; draw(v); }, 3), grid,
        reveal('모범 답과 비교하기', h('p', null, w.model), h('p', { class: 'hint' }, '띄어쓰기, 받침, 문장 끝의 점을 비교해 보세요.')),
        reveal('손으로 따라 쓰기', pad(w.model.replace(/\(.*?\)/g, '').slice(0, 30), { cols: 10 })));
    });
  },
  dict(u, r) {
    return u.dict.map((sentence, i) => {
      const result = h('div', { class: 'diff', 'aria-live': 'polite' });
      const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': '받아쓰기' });
      const check = () => {
        const want = [...sentence];
        const got = [...input.value.trim()];
        const ok = input.value.trim().replace(/[.?!,]/g, '') === sentence.replace(/[.?!,]/g, '');
        r.dict[i] = ok;
        save();
        touchToday();
        result.replaceChildren(h('p', { class: ok ? 'good' : 'bad' }, ok ? '정확해요!' : '빨간 글자를 다시 보세요.'),
          h('p', { class: 'letters' }, want.map((c, j) => h('span', { class: ok || got[j] === c ? '' : 'miss' }, c))));
      };
      return h('div', { class: 'card' }, h('p', { class: 'q' }, `${i + 1}번 문장`),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => speak(sentence) }, '🔊 듣기'), input, h('button', { class: 'btn', onclick: check }, '확인')),
        result, reveal('소리가 안 나오면: 3초 보고 쓰기', h('button', { class: 'btn small', onclick: (e) => { const b = e.target; b.textContent = sentence; setTimeout(() => { b.textContent = '다시 보기'; }, 3000); } }, '문장 보기')));
    });
  },
  quiz(u, r) {
    let right = 0;
    let done = 0;
    const score = h('p', { class: 'score' }, `최고 점수 ${r.best} / ${u.quiz.length}`);
    const onDone = (ok) => {
      right += ok ? 1 : 0;
      done++;
      if (done === u.quiz.length) {
        r.best = Math.max(r.best, right);
        score.textContent = `이번 점수 ${right} / ${u.quiz.length}${right === u.quiz.length ? ' 🎉' : ''}`;
      }
      save();
      touchToday();
    };
    return [u.quiz.map((q, i) => question(q, `${u.id}:${i}`, onDone)), score];
  },
  kanji(u, r, data) {
    const list = kanjiOf([u.titleJa, ...u.ja, ...u.terms.map((t) => t.ja)]).filter((c) => data.strokes[c]);
    if (!list.length) return [h('p', null, '이 단원에는 한자가 없습니다.')];
    const stage = h('div', { class: 'card stage' });
    const show = (c, btn) => {
      stage.replaceChildren(strokeView(data.strokes[c], c), pad(c.repeat(4), { cols: 4, lang: 'ja' }));
      btn.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === btn));
      stage.querySelector('button').click();
    };
    const picks = h('div', { class: 'row kanji-picks' }, list.map((c) => h('button', { class: 'kanji', lang: 'ja', onclick: (e) => show(c, e.currentTarget) }, c)));
    queueMicrotask(() => picks.firstChild.click());
    return [h('p', { class: 'hint' }, '한자를 고르면 획순이 움직입니다. 오른쪽 칸에 따라 써 보세요.'), picks, stage];
  },
};

export function unitPage(data, id, tab = 'read') {
  const u = data.units.find((x) => x.id === id);
  if (!u || !views[tab]) return h('p', null, '없는 단원입니다. ', h('a', { href: '#/' }, '처음으로'));
  const s = data.subjects.find((x) => x.id === u.subject);
  const r = record(u.id);
  const next = data.units.find((x) => x.subject === u.subject && x.week === u.week + 1);
  return h('div', { style: `--c:${s.color};--soft:${s.soft}` },
    h('nav', { class: 'crumb' }, h('a', { href: `#/s/${s.id}` }, `← ${s.ko}`), h('span', null, `${u.week}주 · ★${stars(u.id)}/5`)),
    h('h1', null, u.title), h('p', { class: 'sub' }, ja(u.titleJa)), h('p', { class: 'goal' }, u.goal),
    h('div', { class: 'tabs' }, TABS.map(([k, label]) => h('a', { href: `#/u/${u.id}/${k}`, 'aria-current': k === tab ? 'page' : null }, label))),
    h('section', null, views[tab](u, r, data)),
    h('div', { class: 'row between' }, h('span'), next ? h('a', { class: 'btn', href: `#/u/${next.id}/read` }, `다음 주: ${next.title} →`) : null),
  );
}
