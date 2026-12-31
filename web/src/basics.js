import { h, ja, shuffled } from './ui.js';
import { state, touchToday } from './store.js';
import { speak } from './speech.js';
import { pad, syllablePaths } from './strokes.js';
import { practice } from './practice.js';
import { soundKey, syllable } from './text.js';

const KINDS = {
  hangul: { title: '한글 기초 다지기', back: '한글 기초', lang: 'ko', voice: 'ko-KR', gloss: ja, same: (a, b) => soundKey(a) === soundKey(b), paths: (data, c) => syllablePaths(c) },
  kana: { title: '가나 기초 다지기', back: '가나 기초', lang: 'ja', voice: 'ja-JP', gloss: (t) => t, same: (a, b) => a === b, paths: (data, c) => data.strokes[c] },
};
const FEW = 8;

// 소리만으로는 あ와 ア, 애와 에, を와 お, ュ와 ユ를 가릴 수 없어서 글자 종류와 그 글자가 든 낱말을 함께 보여 줍니다.
// 요즘 소리가 같은 모음은 그 모음이 든 낱말로 가립니다.
const VOWELS = { ㅐ: ['개', '犬《いぬ》'], ㅔ: ['게', 'かに'], ㅒ: ['얘기', '話《はなし》'], ㅖ: ['시계', '時計《とけい》'], ㅙ: ['돼지', 'ぶた'], ㅚ: ['열쇠', 'かぎ'], ㅞ: ['스웨터', 'セーター'] };
export function letterCue(data, kind, c) {
  const { lang, voice } = KINDS[kind];
  if (VOWELS[c]) {
    const [example, gloss] = VOWELS[c];
    return h('div', null, h('p', { class: 'q' }, '□에 든 모음', h('br'), `「${[...example].map((x) => (syllable(x).jung === c ? '□' : x)).join('')}」 `, ja(gloss)),
      h('button', { class: 'btn', onclick: () => speak(example, voice) }, '🔊 듣고 쓰기'));
  }
  const name = kind === 'hangul' ? '한글' : `${/[ぁぃぅぇぉっゃゅょァィゥェォッャュョ]/.test(c) ? '작은 ' : ''}${/\p{Script=Katakana}|ー/u.test(c) ? '가타카나' : '히라가나'}`;
  const [word, meaning] = /[をヲ]/.test(c) ? [`ほん${c}よむ`, '책을 읽다'] : data[kind].flatMap((l) => l.words).find(([w]) => w.length > 1 && w.includes(c)) ?? [];
  return h('div', null, h('p', { class: 'q' }, name, word ? [h('br'), h('span', { lang }, `「${word.replaceAll(c, '□')}」`), ' ', KINDS[kind].gloss(meaning)] : null),
    h('button', { class: 'btn', onclick: () => speak(word ?? c, voice) }, '🔊 듣고 쓰기'));
}

const list = (kind) => (data) => h('div', null, h('h1', null, KINDS[kind].title), h('p', { class: 'sub' }, '획순을 보고, 가리고 쓰고, 낱말을 듣고 고릅니다.'),
  h('ol', { class: 'units' }, data[kind].map((l, i) => h('li', null, h('a', { href: `#/${kind}/${l.id}` },
    h('span', { class: 'week' }, `${i + 1}`), h('span', { class: 'name' }, h('b', null, l.title), h('small', { lang: KINDS[kind].lang }, l.words.map((w) => w[0]).join(' · '))),
    state[kind][l.id] ? h('span', { class: 'star', role: 'img', 'aria-label': '마쳤어요' }, '✔') : null)))));

const lesson = (kind) => (data, id) => {
  const { back, lang, voice, gloss, same, paths } = KINDS[kind];
  const i = data[kind].findIndex((l) => l.id === id);
  const l = data[kind][i];
  if (!l) return list(kind)(data);
  const more = kind === 'hangul' || l.letters.length < FEW ? l.words.flatMap((w) => [...w[0]]) : [];
  const letters = [...new Set([...l.letters, ...more])].filter((c) => paths(data, c));
  const stage = h('div', { class: 'card' });
  const picks = h('div', { class: 'row kanji-picks' }, letters.map((c) => h('button', { class: 'kanji', lang, onclick: (e) => {
    stage.replaceChildren(practice(c, { paths: paths(data, c), strokes: kind === 'kana' ? data.strokes : undefined, lang, cue: letterCue(data, kind, c) }));
    picks.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.currentTarget));
    stage.querySelector('.stroke-box button').click();
  } }, c)));
  queueMicrotask(() => picks.firstChild.click());

  const game = h('div', { class: 'card' });
  let score = 0;
  let round = 0;
  let order = shuffled(l.words.map((w) => w[0]));
  const play = () => {
    if (round === order.length) {
      if (score >= order.length - 1) { state[kind][l.id] = true; touchToday(); }
      game.replaceChildren(h('p', { class: 'score' }, `${order.length}개 중 ${score}개 맞혔어요.`), h('button', { class: 'btn', onclick: () => { score = 0; round = 0; order = shuffled(order); play(); } }, '다시 하기'));
      return;
    }
    const word = order[round];
    // 가나는 おばさん과 おばあさん처럼 짝이 되는 낱말이 바로 옆에 있어서 꼭 함께 보여 줍니다.
    const at = l.words.findIndex((w) => w[0] === word);
    const pair = kind === 'kana' ? l.words[at % 2 ? at - 1 : at + 1]?.[0] : null;
    const others = shuffled(order.filter((w) => !same(w, word) && w !== pair));
    const options = shuffled([word, ...(pair ? [pair] : []), ...others].slice(0, 4));
    const note = h('p', { class: 'feedback', 'aria-live': 'polite' });
    game.replaceChildren(h('p', { class: 'q' }, `듣고 고르기 ${round + 1}/${order.length}`), h('button', { class: 'btn', onclick: () => speak(word, voice) }, '🔊 듣기'),
      h('div', { class: 'answers' }, options.map((o) => h('button', { class: 'choice', lang, onclick: (e) => {
        const ok = o === word;
        score += ok ? 1 : 0;
        round++;
        e.currentTarget.classList.add(ok ? 'right' : 'wrong');
        game.querySelectorAll('.choice').forEach((b) => { b.disabled = true; });
        note.textContent = ok ? '정답!' : `정답은 '${word}'`;
        setTimeout(() => { play(); game.querySelector('button').focus({ preventScroll: true }); }, ok ? 1100 : 2500);
      } }, o))), note);
  };
  play();
  const next = data[kind][i + 1];
  return h('div', null, h('nav', { class: 'crumb' }, h('a', { href: `#/${kind}` }, `← ${back}`), h('span', null, `${i + 1}/${data[kind].length}`)),
    h('h1', null, l.title), h('p', { class: 'goal answer' }, l.tip),
    h('h2', null, '글씨 연습'), picks, stage,
    h('h2', null, '낱말'), h('div', { class: 'cards answer' }, l.words.map(([word, meaning]) => h('div', { class: 'card word' },
      h('button', { class: 'bigword', lang, onclick: () => speak(word, voice) }, word), h('span', null, gloss(meaning)), h('details', null, h('summary', null, '따라 쓰기'), pad(word.repeat(2), { cols: [...word].length, lang }))))),
    h('h2', null, '문장 읽기'), h('div', { class: 'card answer' }, l.sentences.map((s) => h('div', null, h('button', { class: 'sentence', lang, onclick: () => speak(s, voice) }, s), pad(s, { cols: 10, lang })))),
    h('h2', null, '듣기 놀이'), game,
    next ? h('p', null, h('a', { class: 'btn', href: `#/${kind}/${next.id}` }, `다음: ${next.title} →`)) : null);
};

export const basics = Object.fromEntries(Object.keys(KINDS).map((kind) => [kind, (data, id) => (id ? lesson(kind) : list(kind))(data, id)]));
