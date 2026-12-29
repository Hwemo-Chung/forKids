import { h } from './ui.js';
import { state, save } from './store.js';

const norm = (s) => s.toLowerCase().replace(/[\s.,!?'"’“”()]/g, '');
export const isCorrect = (q, value) => (q.type === 'choice' ? value === q.answer : q.answers.some((a) => norm(a) === norm(value)));

export function question(q, key, onDone) {
  const feedback = h('p', { class: 'feedback', 'aria-live': 'polite' });
  const body = h('div', { class: 'answers' });
  let done = false;
  const finish = (value) => {
    if (done || !value.trim()) return;
    done = true;
    const ok = isCorrect(q, value);
    if (ok) delete state.wrong[key];
    else state.wrong[key] = true;
    save();
    feedback.className = `feedback ${ok ? 'good' : 'bad'}`;
    feedback.textContent = `${ok ? '정답!' : `아쉬워요. 정답: ${q.answer ?? q.answers[0]}`} ${q.why}`;
    body.querySelectorAll('button,input').forEach((b) => { b.disabled = true; });
    body.querySelectorAll('button').forEach((b) => {
      if (b.textContent === q.answer) b.classList.add('right');
      else if (b.textContent === value) b.classList.add('wrong');
    });
    onDone?.(ok);
  };
  if (q.type === 'choice') {
    body.append(...q.options.map((o) => h('button', { class: 'choice', onclick: () => finish(o) }, o)));
  } else {
    const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', 'aria-label': '답', onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) finish(input.value); } });
    body.append(input, h('button', { class: 'btn', onclick: () => finish(input.value) }, '확인'));
  }
  return h('div', { class: 'card' }, h('p', { class: 'q' }, q.q), body, feedback);
}
