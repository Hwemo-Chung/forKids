import { h } from './ui.js';
import { state, save } from './store.js';
import { speakList } from './speech.js';
import { accepts, answerKey } from './text.js';

export const isCorrect = (q, value) => (q.type === 'choice' ? value === q.answer : accepts(q.answers, value));

export const wrongKeys = (data) => Object.keys(state.wrong).map((key) => key.split(':'))
  .filter(([id, i]) => Number(i) < data.units.find((u) => u.id === id)?.questions);
export const wrongItems = (data) => wrongKeys(data).map(([id, i]) => {
  const u = data.units.find((x) => x.id === id);
  return { u, q: u.quiz[i], key: `${id}:${i}` };
});

export function question(q, key, onDone) {
  const feedback = h('p', { class: 'feedback', 'aria-live': 'polite' });
  const choices = q.type === 'choice' ? q.options.map((o) => h('button', { class: 'choice', onclick: () => finish(o) }, o)) : [];
  const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': `답: ${q.q}` });
  const send = h('button', { class: 'btn' }, '확인');
  const accept = h('button', { class: 'btn small ghost', onclick: () => {
    if (key) { delete state.wrong[key]; save(); }
    feedback.className = 'feedback good';
    feedback.textContent = '맞은 것으로 바꿨어요.';
    accept.remove();
    onDone(true, true);
  } }, '보호자: 이 답도 맞아요');
  const body = choices.length ? h('div', { class: 'answers' }, choices)
    : h('form', { class: 'answers', onsubmit: (e) => { e.preventDefault(); if (answerKey(input.value)) finish(input.value); } }, input, send);
  function finish(value) {
    const ok = isCorrect(q, value);
    if (key) {
      if (ok) delete state.wrong[key];
      else state.wrong[key] = true;
      save();
    }
    feedback.className = `feedback ${ok ? 'good' : 'bad'}`;
    feedback.textContent = `${ok ? '정답!' : `아쉬워요. 정답: ${q.answer ?? q.answers[0]}`} ${q.why}`;
    [...choices, input, send].forEach((b) => { b.disabled = true; });
    choices.forEach((b, i) => {
      if (q.options[i] === q.answer) b.classList.add('right');
      else if (q.options[i] === value) b.classList.add('wrong');
    });
    if (!ok && !choices.length) feedback.after(accept);
    onDone(ok);
  }
  const listen = h('button', { class: 'say', 'aria-label': '문제 듣기', onclick: () => speakList([q.q, ...(q.options ?? [])], (i) => choices.forEach((b, j) => b.classList.toggle('on', i === j + 1))) }, '🔊');
  return h('div', { class: 'card' }, h('p', { class: 'q' }, q.q, ' ', q.mute ? null : listen), body, feedback);
}
