import { h } from './ui.js';
import { state, save } from './store.js';
import { speakList } from './speech.js';
import { answerKey, isCorrect } from './text.js';

export const wrongKeys = (data) => Object.keys(state.wrong).map((key) => key.split(':'))
  .filter(([id, i]) => Number(i) < data.units.find((u) => u.id === id)?.questions);
export const wrongItems = (data) => wrongKeys(data).map(([id, i]) => {
  const u = data.units.find((x) => x.id === id);
  return { u, q: u.quiz[i], key: `${id}:${i}` };
});

export function question(q, key, onDone) {
  const feedback = h('p', { class: 'feedback', 'aria-live': 'polite' });
  const special = q.type === 'order' || q.type === 'draw';
  const choices = q.type === 'choice' ? q.options.map((o) => h('button', { class: 'choice', onclick: () => finish(o) }, o)) : [];
  const input = special ? null : h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': `답: ${q.q}` });
  const send = special ? null : h('button', { class: 'btn' }, '확인');
  const accept = h('button', { class: 'btn small ghost', onclick: () => {
    if (key) { delete state.wrong[key]; save(); }
    feedback.className = 'feedback good';
    feedback.textContent = '맞은 것으로 바꿨어요.';
    accept.remove();
    onDone(true, true);
  } }, '보호자: 이 답도 맞아요');
  const figure = q.figure ? h('div', { class: 'figure-slot' }) : null;
  const body = special ? h('div', { class: 'special-answer' }) : choices.length ? h('div', { class: 'answers' }, choices)
    : h('form', { class: 'answers', onsubmit: (e) => { e.preventDefault(); if (answerKey(input.value)) finish(input.value); } }, input, send);
  function finish(value) {
    const ok = isCorrect(q, value);
    if (key) {
      if (ok) delete state.wrong[key];
      else state.wrong[key] = true;
      save();
    }
    feedback.className = `feedback ${ok ? 'good' : 'bad'}`;
    const answer = q.type === 'order' ? q.answer.join(' → ') : q.type === 'draw' ? q.answer.map(([x, y]) => `${x},${y}`).join(' → ') : q.answer ?? q.answers?.[0];
    feedback.textContent = `${ok ? '정답!' : `아쉬워요. 정답: ${answer}`} ${q.why}`;
    card.querySelectorAll('button, input').forEach((b) => { b.disabled = true; });
    choices.forEach((b, i) => {
      if (q.options[i] === q.answer) b.classList.add('right');
      else if (q.options[i] === value) b.classList.add('wrong');
    });
    if (!ok && !choices.length && !special) feedback.after(accept);
    onDone(ok);
  }
  const listen = h('button', { class: 'say', 'aria-label': '문제 듣기', onclick: () => speakList([q.q, ...(q.options ?? q.items ?? [])], (i) => choices.forEach((b, j) => b.classList.toggle('on', i === j + 1))) }, '🔊');
  const card = h('div', { class: 'card' }, h('p', { class: 'q' }, q.q, ' ', q.mute ? null : listen), figure, body, feedback);
  if (q.figure || special) import('./quiz-items.js').then((items) => {
    if (q.figure) figure.replaceWith(items.figureElement(q.figure));
    if (special) body.replaceChildren(q.type === 'order' ? items.orderEditor(q, finish) : items.drawEditor(q, finish));
  }).catch(() => {
    if (figure) figure.textContent = '그림을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.';
    if (special) body.textContent = '문항을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.';
  });
  return card;
}
