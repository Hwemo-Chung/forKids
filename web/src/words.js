import { h, ja, reading, shuffled } from './ui.js';
import { mark, known } from './store.js';
import { speak, speakList } from './speech.js';
import { question } from './quiz.js';
import { wordQuestion } from './ask.js';
import { dictationKey, spellings, align, hint } from './text.js';
import { syllablePaths } from './strokes.js';
import { handLine, canHandWrite } from './practice.js';
import { roleOf } from './shape.js';

const SLOW = 0.55;
const stepOf = (id = '') => Number(id.match(/^g(\d)-\d\d$/)?.[1]);
const say = (text, lang) => h('button', { class: 'say', 'aria-label': '소리 듣기', onclick: () => speak(text, lang) }, '🔊');

export const wordGrades = (data, words) => [...new Set(words.map((w) => data.words.find((g) => g.steps.some(([, list]) => list.includes(w)))?.grade).filter(Boolean))];
export const spellingGrades = (data, ids) => [...new Set(ids.map((id) => stepOf(id)).filter((g) => data.spelling.some((x) => x.grade === g)))];

const MARK = (o) => {
  if (o.want === o.got) return o.got;
  if (o.want === ' ') return h('span', { class: 'miss' }, '∨');
  if (o.got === ' ') return h('span', { class: 'miss' }, '⌒');
  if (!o.got) return h('span', { class: 'miss' }, '□');
  return h(o.want ? 'span' : 's', { class: 'miss' }, o.got);
};
const misses = (ops) => ops.filter((o) => o.want !== o.got);
function dictationResult(sentence, value, loose = sentence) {
  const [ops] = spellings(loose).map((s) => align(dictationKey(s), dictationKey(value))).sort((a, b) => misses(a).length - misses(b).length);
  const wrong = misses(ops);
  if (!wrong.length) return { ok: true, view: [h('p', { class: 'good' }, '정확해요!'), h('p', { class: 'letters' }, sentence)] };
  const spacing = (o) => o.want === ' ' || o.got === ' ';
  const letters = wrong.filter((o) => !spacing(o));
  const hints = [...new Set((letters.length ? letters : wrong).map(hint))].slice(0, 2);
  return { ok: false, view: [
    h('p', { class: 'bad' }, letters.length ? '거의 다 왔어요. 표시한 곳을 고쳐 보세요.' : '글자는 다 맞았어요. 띄어쓰기만 고쳐 보세요.'),
    h('p', { class: 'letters' }, ops.map(MARK)), hints.map((t) => h('p', null, t)),
    h('details', null, h('summary', null, '정답 보기'), h('div', { class: 'model' }, h('p', { class: 'letters' }, sentence)))] };
}

function dictationCard(sentence, loose, i) {
  let okOnce = false;
  const label = h('p', { class: 'q' });
  const title = () => { label.textContent = `${i + 1}번 문장${okOnce ? ' ✓ 맞혔어요' : ''}`; };
  title();
  const result = h('div', { 'aria-live': 'polite' });
  const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': `${i + 1}번 문장 받아쓰기` });
  const check = (e) => {
    e.preventDefault();
    if (!dictationKey(input.value)) {
      result.replaceChildren(h('p', null, '먼저 듣고 써 보세요.'));
      return;
    }
    const { ok, view } = dictationResult(sentence, input.value, loose ?? sentence);
    if (ok) okOnce = true;
    title();
    result.replaceChildren(...view.flat());
  };
  const peek = h('button', { class: 'btn small', onclick: () => {
    peek.textContent = sentence;
    peek.disabled = true;
    setTimeout(() => { peek.textContent = '다시 보기'; peek.disabled = false; }, 3000);
  } }, '문장 보기');
  const byHand = canHandWrite(sentence) ? (() => {
    const box = h('details', { ontoggle: () => { if (box.open && !box.querySelector('.pad')) box.append(h('p', { class: 'hint' }, '한 칸에 한 글자씩 쓰고, 띄어 쓰는 곳은 한 칸을 비워요.'), handLine(loose ?? sentence, syllablePaths)); } }, h('summary', null, '손으로 쓰고 글씨 확인하기'));
    return box;
  })() : null;
  return h('div', { class: 'card' }, label,
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => speak(sentence) }, '🔊 듣기'), h('button', { class: 'btn ghost', onclick: () => speakList(sentence.split(' '), undefined, { rate: SLOW }) }, '🐢 낱말씩 천천히')),
    h('form', { class: 'row dictation', onsubmit: check }, input, h('button', { class: 'btn' }, '확인')),
    result, h('details', null, h('summary', null, '소리가 안 나오면: 3초 보고 쓰기'), h('div', { class: 'model' }, peek)), byHand);
}

export function wordReviewDrill(entries, pool, onEnd) {
  const box = h('div', { class: 'drill' });
  const list = shuffled(entries).map((w) => [w, wordQuestion(w, pool)]);
  let right = 0;
  const show = (i) => {
    if (i === list.length) {
      const tail = onEnd();
      if (tail) box.replaceChildren(h('p', { class: 'score' }, `${list.length}개 중 ${right}개 맞혔어요.`), tail);
      return;
    }
    const [w, q] = list[i];
    box.replaceChildren(h('p', { class: 'hint' }, `${i + 1} / ${list.length}`), question(q, null, (ok) => {
      right += ok ? 1 : 0;
      mark(`v:${w.w}`, ok);
      speak(w.w);
      const next = h('button', { class: 'btn', onclick: () => show(i + 1) }, i + 1 < list.length ? '다음' : '결과 보기');
      box.append(next);
      next.focus({ preventScroll: true });
    }));
  };
  show(0);
  return box;
}

function wordWriteDrill(entries, onEnd) {
  const box = h('div', { class: 'drill' });
  const list = shuffled(entries);
  let right = 0;
  const show = (i) => {
    if (i === list.length) { box.replaceChildren(h('p', { class: 'score' }, `${list.length}개 중 ${right}개 맞혔어요.`), onEnd()); return; }
    const w = list[i];
    let done = false;
    const q = { type: 'short', mute: true, q: `뜻: ${w.meaning}`, answers: [w.w], why: `${w.w} (${w.ex})` };
    const card = question(q, null, (ok, changed) => {
      if (changed) { right++; mark(`v:${w.w}`, true); return; }
      if (done) return;
      done = true;
      right += ok ? 1 : 0;
      mark(`v:${w.w}`, ok);
      const next = h('button', { class: 'btn', onclick: () => show(i + 1) }, i + 1 < list.length ? '다음' : '결과 보기');
      box.append(next);
      next.focus({ preventScroll: true });
    });
    box.replaceChildren(h('p', { class: 'hint' }, `${i + 1} / ${list.length}`),
      h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => speak(w.w) }, '🔊 낱말 듣기'), h('button', { class: 'btn small ghost', onclick: () => speak(w.meaning) }, '🔊 뜻 듣기')),
      card);
    speak(w.w);
  };
  show(0);
  return box;
}

export function spellingReviewDrill(steps, onEnd) {
  const box = h('div', { class: 'drill' });
  const queue = steps.flatMap((step) => step.items.map((q, idx) => ({ step, q, idx })));
  const results = new Map(steps.map((s) => [s.id, { right: 0, total: s.items.length }]));
  let totalRight = 0;
  const show = (i) => {
    if (i === queue.length) {
      const tail = onEnd();
      if (tail) box.replaceChildren(h('p', { class: 'score' }, `${queue.length}문제 중 ${totalRight}개 맞혔어요.`), tail);
      return;
    }
    const { step, q, idx } = queue[i];
    box.replaceChildren(h('p', { class: 'hint' }, `${step.title} · ${i + 1} / ${queue.length}`), question(q, null, (ok) => {
      const r = results.get(step.id);
      if (ok) { r.right++; totalRight++; }
      if (idx + 1 === r.total) mark(`s:${step.id}`, r.right === r.total);
      const next = h('button', { class: 'btn', onclick: () => show(i + 1) }, i + 1 < queue.length ? '다음' : '결과 보기');
      box.append(next);
      next.focus({ preventScroll: true });
    }));
  };
  show(0);
  return box;
}

function wordsOverview(data) {
  return h('div', null, h('h1', null, '낱말 다지기'), h('p', { class: 'sub' }, '뜻과 예문을 읽고, 고르고, 듣고 씁니다. 틀린 낱말은 오늘의 연습에 다시 나옵니다.'),
    data.words.map(({ grade, steps }) => {
      const all = steps.flatMap(([, list]) => list);
      return h('section', null, h('h2', null, `${grade}학년 ${roleOf(grade)} · ${all.length}개 중 ${all.filter((w) => known(`v:${w}`)).length}개 알아요`),
        h('ol', { class: 'units' }, steps.map(([title, list], i) => h('li', null, h('a', { href: `#/words/g${grade}-${String(i + 1).padStart(2, '0')}` },
          h('span', { class: 'week' }, `${i + 1}`), h('span', { class: 'name' }, h('b', null, title), h('small', null, list.join(' · '))),
          list.every((w) => known(`v:${w}`)) ? h('span', { class: 'star', role: 'img', 'aria-label': '마쳤어요' }, '✔') : null)))));
    }));
}

export function wordsPage(data, id) {
  const grade = stepOf(id);
  const steps = data.wordSteps[grade];
  const i = steps?.findIndex((s) => s.id === id) ?? -1;
  if (i < 0) return wordsOverview(data);
  const step = steps[i];
  const pool = steps.flatMap((s) => s.words);
  const test = h('div');
  const controls = () => h('div', { class: 'row' },
    h('button', { class: 'btn', onclick: startChoice }, '뜻 보고 고르기'),
    h('button', { class: 'btn ghost', onclick: startWrite }, '듣고 쓰기'));
  const startChoice = () => test.replaceChildren(wordReviewDrill(step.words, pool, controls));
  const startWrite = () => test.replaceChildren(wordWriteDrill(step.words, controls));
  test.append(controls());
  const next = steps[i + 1];
  return h('div', null,
    h('nav', { class: 'crumb' }, h('a', { href: '#/words' }, '← 낱말 다지기'), h('span', null, `${grade}학년 ${roleOf(grade)} ${i + 1}/${steps.length}`)),
    h('h1', null, step.title),
    h('div', { class: 'word-cards' }, step.words.map((w) => h('div', { class: 'card' },
      h('div', { class: 'row between' },
        h('div', { class: 'row' }, h('b', { class: 'word-head' }, w.w), say(w.w)),
        h('div', { class: 'row' }, ja(w.ja), h('button', { class: 'say', lang: 'ja', onclick: () => speak(reading(w.ja), 'ja-JP') }, '🔊 日本語'))),
      h('p', { class: 'word-meaning' }, w.meaning),
      h('p', { class: 'hint' }, w.ex, ' ', say(w.ex))))),
    h('h2', null, '확인 문제'), test,
    next ? h('p', null, h('a', { class: 'btn', href: `#/words/${next.id}` }, `다음: ${next.title} →`)) : null);
}

function spellingOverview(data) {
  return h('div', null, h('h1', null, '맞춤법 다지기'), h('p', { class: 'sub' }, '규칙을 읽고 여섯 문제를 푼 뒤 받아쓰기로 다집니다. 틀린 단계는 오늘의 연습에 다시 나옵니다.'),
    data.spelling.map(({ grade, steps }) => {
      const done = steps.filter((_, i) => known(`s:g${grade}-${String(i + 1).padStart(2, '0')}`)).length;
      return h('section', null, h('h2', null, `${grade}학년 ${roleOf(grade)} · ${steps.length}단계 중 ${done}단계 완료`),
        h('ol', { class: 'units' }, steps.map((title, i) => {
          const sid = `g${grade}-${String(i + 1).padStart(2, '0')}`;
          return h('li', null, h('a', { href: `#/spelling/${sid}` },
            h('span', { class: 'week' }, `${i + 1}`), h('span', { class: 'name' }, h('b', null, title)),
            known(`s:${sid}`) ? h('span', { class: 'star', role: 'img', 'aria-label': '마쳤어요' }, '✔') : null));
        })));
    }));
}

export function spellingPage(data, id) {
  const grade = stepOf(id);
  const steps = data.spellingSteps[grade];
  const i = steps?.findIndex((s) => s.id === id) ?? -1;
  if (i < 0) return spellingOverview(data);
  const step = steps[i];
  const itemsBox = h('div', { class: 'spelling-items' });
  const startItems = () => {
    let right = 0;
    let done = 0;
    const score = h('p', { class: 'score', 'aria-live': 'polite' });
    const onDone = (ok) => {
      right += ok ? 1 : 0;
      done++;
      if (done === step.items.length) {
        mark(`s:${step.id}`, right === step.items.length);
        score.textContent = `이번 점수 ${right} / ${step.items.length}${right === step.items.length ? ' 🎉' : ''}`;
        itemsBox.append(h('div', { class: 'row center' }, h('button', { class: 'btn', onclick: startItems }, '다시 풀기')));
      }
    };
    itemsBox.replaceChildren(...step.items.map((q) => question(q, null, onDone)), score);
  };
  startItems();
  const dictBox = h('div', { class: 'spelling-dict' }, step.dict.map((sentence, idx) => dictationCard(sentence, step.loose?.[idx], idx)));
  const next = steps[i + 1];
  return h('div', null,
    h('nav', { class: 'crumb' }, h('a', { href: '#/spelling' }, '← 맞춤법 다지기'), h('span', null, `${grade}학년 ${roleOf(grade)} ${i + 1}/${steps.length}`)),
    h('h1', null, step.title),
    h('p', { class: 'goal' }, step.rule.text, ' ', h('small', null, `(${step.rule.source})`)),
    h('h2', null, '골라 보기'), itemsBox,
    h('h2', null, '받아쓰기'), dictBox,
    next ? h('p', null, h('a', { class: 'btn', href: `#/spelling/${next.id}` }, `다음: ${next.title} →`)) : null);
}
