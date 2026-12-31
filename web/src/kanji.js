import { h, ja, reading, shuffled } from './ui.js';
import { mark, due, known } from './store.js';
import { letterCue } from './basics.js';
import { speak } from './speech.js';
import { practice } from './practice.js';
import { question } from './quiz.js';
import { plain, readQuestion, fillQuestion } from './ask.js';
import { syllablePaths } from './strokes.js';
import { roleOf } from './shape.js';
import { wordReviewDrill, spellingReviewDrill } from './words.js';

const gradeOf = (data, c) => data.kanji.find((g) => g.steps.some(([, chars]) => chars.includes(c)))?.grade;
export const kanjiGrades = (data, chars) => [...new Set(chars.map((c) => gradeOf(data, c)).filter(Boolean))];
export const stepOf = (id = '') => Number(id.match(/^g(\d)-\d\d$/)?.[1]);

function drill(entries, pool, onEnd) {
  const box = h('div', { class: 'drill' });
  const list = shuffled(entries).map((k, i) => [k, (i % 2 ? fillQuestion : readQuestion)(k, pool)]);
  let right = 0;
  const show = (i) => {
    if (i === list.length) { box.replaceChildren(h('p', { class: 'score' }, `${list.length}개 중 ${right}개 맞혔어요.`), onEnd()); return; }
    const [k, q] = list[i];
    box.replaceChildren(h('p', { class: 'hint' }, `${i + 1} / ${list.length}`), question(q, null, (ok) => {
      right += ok ? 1 : 0;
      mark(`r:${k.c}`, ok);
      speak(q.say, 'ja-JP');
      const next = h('button', { class: 'btn', onclick: () => show(i + 1) }, i + 1 < list.length ? '다음' : '결과 보기');
      box.append(next);
      next.focus({ preventScroll: true });
    }));
  };
  show(0);
  return box;
}

const cueOf = (k) => h('p', { class: 'q' }, `${k.ko}`, h('br'), `「${plain(k.words[0]).replaceAll(k.c, '□')}」 ${reading(k.words[0])}`);

function overview(data) {
  return h('div', null, h('h1', null, '한자 다지기'), h('p', { class: 'sub' }, '읽고, 가리고 쓰고, 며칠 뒤 다시 풉니다. 틀린 한자는 오늘의 연습에 다시 나옵니다.'),
    data.kanji.map(({ grade, steps }) => {
      const chars = steps.flatMap(([, list]) => [...list]);
      return h('section', null, h('h2', null, `${grade}학년 ${roleOf(grade)} · ${chars.length}자 중 ${chars.filter((c) => known(`r:${c}`)).length}자 읽기, ${chars.filter((c) => known(`w:${c}`)).length}자 쓰기`),
        h('ol', { class: 'units' }, steps.map(([title, list], i) => h('li', null, h('a', { href: `#/kanji/g${grade}-${String(i + 1).padStart(2, '0')}` },
          h('span', { class: 'week' }, `${i + 1}`), h('span', { class: 'name' }, h('b', null, title), h('small', { lang: 'ja' }, [...list].join(' '))),
          [...list].every((c) => known(`r:${c}`) && known(`w:${c}`)) ? h('span', { class: 'star', role: 'img', 'aria-label': '마쳤어요' }, '✔') : null)))));
    }));
}

export function kanjiPage(data, id) {
  const steps = data.kanjiSteps[stepOf(id)];
  const i = steps?.findIndex((s) => s.id === id) ?? -1;
  if (i < 0) return overview(data);
  const step = steps[i];
  const stage = h('div', { class: 'card' });
  const picks = h('div', { class: 'row kanji-picks' }, step.kanji.map((k) => h('button', { class: 'kanji', lang: 'ja', onclick: (e) => {
    picks.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.currentTarget));
    stage.replaceChildren(h('h3', null, h('span', { class: 'answer', lang: 'ja' }, k.c), ` ${k.ko}`), h('p', { class: 'readings', lang: 'ja' }, [['음', k.on], ['훈', k.kun]].filter(([, v]) => v !== '-').map(([name, v]) => h('span', null, h('small', null, name), ` ${v}　`))),
      h('div', { class: 'row answer' }, k.words.map((w) => h('button', { class: 'say', onclick: () => speak(reading(w), 'ja-JP') }, ja(w), ' 🔊'))),
      practice(k.c, { paths: data.strokes[k.c], strokes: data.strokes, lang: 'ja', cue: cueOf(k) }));
  } }, k.c)));
  queueMicrotask(() => picks.firstChild.click());
  const test = h('div');
  const pool = steps.flatMap((s) => s.kanji);
  const begin = () => test.replaceChildren(drill(step.kanji, pool, () => h('button', { class: 'btn', onclick: begin }, '다시 풀기')));
  test.append(h('button', { class: 'btn', onclick: begin }, `읽기 문제 ${step.kanji.length}개 풀기`));
  const next = steps[i + 1];
  return h('div', null, h('nav', { class: 'crumb' }, h('a', { href: '#/kanji' }, '← 한자 다지기'), h('span', null, `${stepOf(id)}학년 ${roleOf(stepOf(id))} ${i + 1}/${steps.length}`)),
    h('h1', null, step.title), picks, stage,
    h('h2', null, '문장으로 읽기'), h('div', { class: 'card jp answer' }, step.ja.map(([line, meaning]) => h('div', null, h('p', null, ja(line), ' ', h('button', { class: 'say', 'aria-label': '소리 듣기', onclick: () => speak(reading(line), 'ja-JP') }, '🔊')), h('details', null, h('summary', null, '우리말 뜻'), h('p', null, meaning))))),
    h('h2', null, '확인 문제'), test,
    next ? h('p', null, h('a', { class: 'btn', href: `#/kanji/${next.id}` }, `다음: ${next.title} →`)) : null);
}

const LIMIT = 20;
export function todayPage(data) {
  const entries = new Map(Object.values(data.kanjiSteps).flat().flatMap((s) => s.kanji).map((k) => [k.c, k]));
  const read = due('r').map((c) => entries.get(c)).filter(Boolean).slice(0, LIMIT);
  const write = due('w').filter((c) => data.strokes[c] || syllablePaths(c)).slice(0, LIMIT);
  const wordPool = Object.values(data.wordSteps).flat().flatMap((s) => s.words);
  const wordMap = new Map(wordPool.map((w) => [w.w, w]));
  const words = due('v').map((w) => wordMap.get(w)).filter(Boolean).slice(0, LIMIT);
  const spellMap = new Map(Object.values(data.spellingSteps).flat().map((s) => [s.id, s]));
  const spellings = due('s').map((id) => spellMap.get(id)).filter(Boolean).slice(0, 5);
  const box = h('div');
  const finish = () => { box.replaceChildren(h('p', { class: 'score' }, '오늘의 연습을 마쳤어요.'), h('a', { class: 'btn', href: '#/' }, '처음으로')); };
  const doSpellings = () => {
    if (!spellings.length) return finish();
    box.replaceChildren(spellingReviewDrill(spellings, finish));
  };
  const doWords = () => {
    if (!words.length) return doSpellings();
    box.replaceChildren(wordReviewDrill(words, wordPool, () => (spellings.length
      ? h('button', { class: 'btn', onclick: doSpellings }, '이어서 맞춤법')
      : finish())));
  };
  const writing = (i) => {
    if (i === write.length) {
      if (words.length) return doWords();
      if (spellings.length) return doSpellings();
      return finish();
    }
    const c = write[i];
    const k = entries.get(c);
    const lang = data.strokes[c] ? 'ja' : 'ko';
    box.replaceChildren(h('p', { class: 'hint' }, `가리고 쓰기 ${i + 1} / ${write.length}`), practice(c, { paths: data.strokes[c] ?? syllablePaths(c), strokes: data.strokes, lang, from: 2, onEnd: () => writing(i + 1),
      cue: k ? cueOf(k) : letterCue(data, lang === 'ja' ? 'kana' : 'hangul', c) }));
  };
  if (read.length) {
    const nextLabel = write.length || (!words.length && !spellings.length) ? '이어서 쓰기' : words.length ? '이어서 낱말' : '이어서 맞춤법';
    box.append(drill(read, [...entries.values()], () => h('button', { class: 'btn', onclick: () => writing(0) }, nextLabel)));
  } else writing(0);
  const summary = (() => {
    const total = read.length + write.length + words.length + spellings.length;
    if (!total) return '오늘 다시 볼 글자가 없어요.';
    if (!words.length && !spellings.length) return `읽기 ${read.length}개, 쓰기 ${write.length}개`;
    return [['읽기', read.length], ['쓰기', write.length], ['낱말', words.length], ['맞춤법', spellings.length]]
      .filter(([, n]) => n).map(([label, n]) => `${label} ${n}개`).join(', ');
  })();
  return h('div', null, h('h1', null, '오늘의 연습'), h('p', { class: 'sub' }, summary), box);
}
