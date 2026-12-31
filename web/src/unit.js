import { h, ja, reading, kanjiOf } from './ui.js';
import { state, save, unit as record, touchToday, stars, progress } from './store.js';
import { speak, speakList, stop } from './speech.js';
import { sentences, syllable, dictationKey, spellings, align, hint } from './text.js';
import { pad, syllablePaths } from './strokes.js';
import { practice, handLine, canHandWrite } from './practice.js';
import { question } from './quiz.js';

export const TABS = [['read', '읽기'], ['words', '낱말'], ['ask', '질문'], ['write', '쓰기'], ['dict', '받아쓰기'], ['quiz', '퀴즈'], ['kanji', '한자']];
const SLOW = 0.55;
const say = (text, lang) => h('button', { class: 'say', 'aria-label': '소리 듣기', onclick: () => speak(text, lang) }, '🔊');

function area(label, value, onInput, rows = 2) {
  const t = h('textarea', { rows, spellcheck: 'false', 'aria-label': label });
  t.value = value ?? '';
  t.addEventListener('input', () => { onInput(t.value); touchToday(); });
  return t;
}
function reveal(label, ...content) {
  return h('details', null, h('summary', null, label), h('div', { class: 'model' }, content));
}

function syllables(word) {
  const letters = word.replace(/[^\p{L}\p{N}]/gu, '');
  return h('div', { class: 'card syllables' },
    h('div', { class: 'row' }, [...letters].map((c) => {
      const s = syllable(c);
      return h('button', { class: 'syllable', onclick: () => speak(c, undefined, SLOW) }, h('b', null, c),
        s ? h('span', { class: 'jamo' }, h('i', { class: 'cho' }, s.cho), h('i', { class: 'jung' }, s.jung), s.jong ? h('i', { class: 'jong' }, s.jong) : null) : null);
    })),
    h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => speak(letters, undefined, SLOW) }, '🔊 천천히'),
      h('button', { class: 'btn small ghost', onclick: () => speak(letters) }, '🔊 이어서'),
      h('small', null, h('i', { class: 'cho' }, '첫소리'), ' ', h('i', { class: 'jung' }, '모음'), ' ', h('i', { class: 'jong' }, '받침'))));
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

// 그 한자가 처음 나온 말에서 한자를 가리고 읽기를 보여 줍니다.
function kanjiCue(u, c) {
  const from = [...u.terms.map((t) => [t.ja, t.word]), [u.titleJa, u.title], ...u.ja.map((l) => [l, ''])];
  for (const [text, meaning] of from) {
    const [, run, yomi] = [...text.matchAll(/([\p{Script=Han}々]+)《([^》]*)》/gu)].find((m) => m[1].includes(c)) ?? [];
    if (run) return h('p', { class: 'q' }, h('span', { lang: 'ja' }, `「${run.replaceAll(c, '□')}」 ${yomi}`), meaning ? [h('br'), meaning] : null);
  }
  return null;
}

const views = {
  read(u, r) {
    const list = u.text.flatMap((line) => sentences(line));
    const passage = h('article', { class: 'card' });
    const helper = h('div', { class: 'helper' });
    const mark = (i) => passage.querySelectorAll('.sentence').forEach((b, j) => b.classList.toggle('on', i === j));
    const bySentence = () => passage.replaceChildren(...u.text.map((line) => h('p', { class: 'passage' }, sentences(line).map((s) => [h('button', { class: 'sentence', onclick: () => speak(s) }, s), ' ']))));
    const byWord = () => passage.replaceChildren(...u.text.map((line) => h('p', { class: 'passage words' }, line.split(/\s+/).map((w) => [h('button', { class: 'word-pick', onclick: (e) => {
      passage.querySelectorAll('.word-pick').forEach((b) => b.classList.toggle('on', b === e.currentTarget));
      helper.replaceChildren(syllables(w));
      speak(w);
    } }, w), ' ']))));
    const setMode = (words) => {
      stop();
      helper.replaceChildren();
      (words ? byWord : bySentence)();
      modes.forEach((b, i) => b.setAttribute('aria-pressed', String(words === Boolean(i))));
      tip.textContent = words ? '어려운 낱말을 누르면 글자를 하나씩 나누어 보여 줍니다.' : '문장을 누르면 읽어 줍니다. 듣고 나서 혼자 소리 내어 읽어 보세요.';
    };
    const tip = h('p', { class: 'hint' });
    const modes = ['문장 듣기', '낱말 나누기'].map((label, i) => h('button', { class: 'btn small ghost', onclick: () => setMode(Boolean(i)) }, label));
    setMode(false);
    const count = h('span', { class: 'count' }, `읽은 횟수 ${r.reads}`);
    const speed = h('select', { 'aria-label': '읽기 빠르기', onchange: (e) => { state.settings.rate = Number(e.target.value); save(); } },
      [[0.65, '천천히'], [0.85, '보통'], [1, '빠르게']].map(([v, l]) => h('option', { value: v, selected: v === state.settings.rate }, l)));
    return [
      h('div', { class: 'row' }, modes), tip,
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: () => { if (!passage.querySelector('.sentence')) setMode(false); speakList(list, mark); } }, '▶ 모두 듣기'),
        h('button', { class: 'btn ghost', onclick: stop }, '■ 멈춤'), speed),
      passage, helper,
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { r.reads++; touchToday(); count.textContent = `읽은 횟수 ${r.reads}`; } }, '소리 내어 읽었어요'), count),
      h('article', { class: 'card jp' }, h('h3', { lang: 'ja' }, '日本語で読もう ', say(u.ja.map(reading).join(' '), 'ja-JP')), u.ja.map((l) => h('p', null, ja(l))),
        reveal('따라 쓰기', u.ja.map((l) => pad(reading(l), { cols: 12, lang: 'ja' })))),
    ];
  },
  words(u) {
    return [h('p', { class: 'hint' }, '카드를 누르면 뒤집힙니다.'), h('div', { class: 'cards' }, u.terms.map((t) => {
      const card = h('button', { class: 'flip', onclick: () => card.classList.toggle('turned') },
        h('span', { class: 'front' }, h('b', null, t.word)),
        h('span', { class: 'back' }, h('b', null, ja(t.ja)), h('small', null, t.meaning), t.extra ? h('small', { class: 'extra' }, t.extra) : null));
      return h('div', { class: 'flip-wrap' }, card, h('div', { class: 'row center' }, say(t.word), h('button', { class: 'say', lang: 'ja', onclick: () => speak(reading(t.ja), 'ja-JP') }, '🔊 日本語')));
    }))];
  },
  ask(u, r) {
    return u.read.map((q, i) => h('div', { class: 'card' },
      h('p', { class: 'q' }, `${i + 1}. ${q.q} `, say(q.q)),
      area(q.q, r.answers[i], (v) => { if (v.trim()) r.answers[i] = v; else delete r.answers[i]; }),
      reveal('모범 답과 비교하기', h('p', null, q.a), h('p', { class: 'hint' }, q.why))));
  },
  write(u, r) {
    return u.write.map((w, i) => {
      const grid = h('div', { class: 'manuscript', 'aria-hidden': 'true' });
      const draw = (v) => {
        const cells = v.split('\n').flatMap((line) => [...line, ...Array((10 - ([...line].length % 10)) % 10).fill('')]);
        while (cells.length < 40) cells.push('');
        grid.replaceChildren(...cells.map((c) => h('span', null, c)));
      };
      draw(r.writes[i] ?? '');
      return h('div', { class: 'card' }, h('p', { class: 'q' }, `${i + 1}. ${w.prompt} `, say(w.prompt)),
        area(w.prompt, r.writes[i], (v) => { r.writes[i] = v; draw(v); }, 3), grid,
        reveal('모범 답과 비교하기', h('p', null, w.model), h('p', { class: 'hint' }, '띄어쓰기, 받침, 문장 끝의 점을 비교해 보세요.')),
        reveal('손으로 따라 쓰기', pad(w.model.replace(/\(.*?\)/g, '').trim(), { cols: 10 })));
    });
  },
  dict(u, r) {
    return [h('p', { class: 'hint' }, '듣고 써 보세요. 틀려도 고쳐서 다시 확인할 수 있어요.'), u.dict.map((sentence, i) => {
      const label = h('p', { class: 'q' });
      const title = () => { label.textContent = `${i + 1}번 문장${r.dict[i] ? ' ✓ 맞혔어요' : ''}`; };
      title();
      const result = h('div', { 'aria-live': 'polite' });
      const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': `${i + 1}번 문장 받아쓰기` });
      const check = (e) => {
        e.preventDefault();
        if (!dictationKey(input.value)) {
          result.replaceChildren(h('p', null, '먼저 듣고 써 보세요.'));
          return;
        }
        const { ok, view } = dictationResult(sentence, input.value, u.loose[i]);
        if (ok) r.dict[i] = true;
        touchToday();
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
        result, reveal('소리가 안 나오면: 3초 보고 쓰기', peek), canHandWrite(sentence) ? byHand(u.loose[i] ?? sentence) : null);
    })];
  },
  quiz(u, r) {
    const box = h('div');
    const start = () => {
      let right = 0;
      let done = 0;
      const score = h('p', { class: 'score', 'aria-live': 'polite' }, `최고 점수 ${r.best} / ${u.quiz.length}`);
      const onDone = (ok, changed) => {
        if (changed) {
          r.best = Math.max(r.best, ++right);
          if (done === u.quiz.length) score.textContent = `이번 점수 ${right} / ${u.quiz.length}`;
          touchToday();
          return;
        }
        right += ok ? 1 : 0;
        done++;
        if (done === u.quiz.length) {
          r.best = Math.max(r.best, right);
          score.textContent = `이번 점수 ${right} / ${u.quiz.length}${right === u.quiz.length ? ' 🎉' : ''}`;
          box.append(h('div', { class: 'row center' }, h('button', { class: 'btn', onclick: () => { stop(); start(); box.scrollIntoView(); } }, '처음부터 다시 풀기')));
        }
        touchToday();
      };
      box.replaceChildren(...u.quiz.map((q, i) => question(q, `${u.id}:${i}`, onDone)), score);
    };
    start();
    return box;
  },
  kanji(u, r, data) {
    const list = kanjiOf([u.titleJa, ...u.ja, ...u.terms.map((t) => t.ja)]).filter((c) => data.strokes[c]);
    if (!list.length) return [h('p', null, '이 단원에는 한자가 없습니다.')];
    const stage = h('div', { class: 'card' });
    const show = (c, btn) => {
      stage.replaceChildren(practice(c, { paths: data.strokes[c], strokes: data.strokes, lang: 'ja', cue: kanjiCue(u, c), remember: data.kanji.some((g) => g.steps.some(([, chars]) => chars.includes(c))) }));
      btn.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === btn));
      stage.querySelector('.stroke-box button').click();
    };
    const picks = h('div', { class: 'row kanji-picks' }, list.map((c) => h('button', { class: 'kanji', lang: 'ja', onclick: (e) => show(c, e.currentTarget) }, c)));
    queueMicrotask(() => picks.firstChild.click());
    return [h('p', { class: 'hint' }, '한자를 고르면 획순이 움직입니다. 옆이나 아래 칸에 따라 써 보세요.'), picks, stage];
  },
};

export function unitPage(data, id, tab = 'read') {
  const u = data.units.find((x) => x.id === id);
  if (!u || !views[tab]) return h('div', null, h('h1', null, '없는 단원입니다'), h('a', { href: '#/' }, '처음으로'));
  const s = data.subjects.find((x) => x.id === u.subject);
  const r = record(u.id);
  const next = data.units.find((x) => x.subject === u.subject && x.week === u.week + 1);
  return h('div', { class: 'tinted', style: `--c:${s.color};--tint:${s.soft}` },
    h('nav', { class: 'crumb' }, h('a', { href: `#/s/${s.id}` }, `← ${s.grade}학년 ${s.ko}`), h('span', null, `${u.week}주 · `, h('span', { 'data-stars': u.id }, `★${stars(u.id)}/5`))),
    h('h1', null, u.title), h('p', { class: 'sub answer' }, ja(u.titleJa)), h('p', { class: 'goal' }, u.goal),
    h('nav', { class: 'tabs', 'aria-label': '활동' }, TABS.map(([k, label]) => h('a', { href: `#/u/${u.id}/${k}`, class: progress(u.id)[k] ? 'done' : null, 'data-part': k, 'data-unit': u.id, 'aria-current': k === tab ? 'page' : null }, label))),
    h('section', null, views[tab](u, r, data)),
    h('div', { class: 'row between' }, h('span'), next ? h('a', { class: 'btn', href: `#/u/${next.id}/read` }, `다음 주: ${next.title} →`) : null),
  );
}
