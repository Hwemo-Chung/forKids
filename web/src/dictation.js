import { h } from './ui.js';
import { speak, speakList } from './speech.js';
import { dictationKey, spellings, align, hint } from './text.js';
import { syllablePaths } from './strokes.js';
import { handLine, canHandWrite } from './practice.js';

export const SLOW = 0.55;
export function reveal(label, ...content) {
  return h('details', null, h('summary', null, label), h('div', { class: 'model' }, content));
}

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
    reveal('정답 보기', h('p', { class: 'letters' }, sentence))] };
}

function byHand(sentence) {
  const box = h('details', { ontoggle: () => { if (box.open && !box.querySelector('.pad')) box.append(h('p', { class: 'hint' }, '한 칸에 한 글자씩 쓰고, 띄어 쓰는 곳은 한 칸을 비워요.'), handLine(sentence, syllablePaths)); } }, h('summary', null, '손으로 쓰고 글씨 확인하기'));
  return box;
}

// 문장을 듣고 쓰는 카드. ^가 든 원고(loose)는 붙여 써도 되는 자리를 알려 줍니다.
export function dictationCard(sentence, loose = sentence, i = 0, { passed, onTry } = {}) {
  let done = false;
  const label = h('p', { class: 'q' });
  const title = () => { label.textContent = `${i + 1}번 문장${(passed ? passed() : done) ? ' ✓ 맞혔어요' : ''}`; };
  title();
  const result = h('div', { 'aria-live': 'polite' });
  const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': `${i + 1}번 문장 받아쓰기` });
  const check = (e) => {
    e.preventDefault();
    if (!dictationKey(input.value)) {
      result.replaceChildren(h('p', null, '먼저 듣고 써 보세요.'));
      return;
    }
    const { ok, view } = dictationResult(sentence, input.value, loose);
    done ||= ok;
    onTry?.(ok);
    title();
    result.replaceChildren(...view.flat());
  };
  const peek = h('button', { class: 'btn small', onclick: () => {
    peek.textContent = sentence;
    peek.disabled = true;
    setTimeout(() => { peek.textContent = '다시 보기'; peek.disabled = false; }, 3000);
  } }, '문장 보기');
  return h('div', { class: 'card' }, label,
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => speak(sentence) }, '🔊 듣기'), h('button', { class: 'btn ghost', onclick: () => speakList(sentence.split(' '), undefined, { rate: SLOW }) }, '🐢 낱말씩 천천히')),
    h('form', { class: 'row dictation', onsubmit: check }, input, h('button', { class: 'btn' }, '확인')),
    result, reveal('소리가 안 나오면: 3초 보고 쓰기', peek), canHandWrite(sentence) ? byHand(loose) : null);
}
