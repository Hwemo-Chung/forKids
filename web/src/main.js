import './generated/fonts.css';
import './style.css';
import { h } from './ui.js';
import { state, save, stars, progress, due, onOtherTab } from './store.js';
import { stop } from './speech.js';
import { data, loadTitles, loadUnits, loadStrokes, loadKanji, loadWords, loadSpelling } from './data.js';
import { wrongKeys } from './quiz.js';
import { unitPage } from './unit.js';
import { gradesIn, home, subjectPage, checkPage, review, parent } from './pages.js';
import { basics } from './basics.js';
import { kanjiPage, kanjiGrades, stepOf, todayPage } from './kanji.js';
import { wordsPage, spellingPage, wordGrades, spellingGrades } from './words.js';

const app = document.getElementById('app');
const apply = () => {
  document.documentElement.classList.toggle('no-furigana', !state.settings.furigana);
  document.documentElement.classList.toggle('big', state.settings.big);
};
const toggle = (key, label) => h('button', { class: 'btn small ghost', 'aria-pressed': String(state.settings[key]), onclick: (e) => {
  state.settings[key] = !state.settings[key];
  e.currentTarget.setAttribute('aria-pressed', String(state.settings[key]));
  save();
  apply();
} }, label);

document.getElementById('top').append(h('a', { href: '#/', class: 'logo' }, '두 나라 배움터'),
  h('nav', { 'aria-label': '메뉴' }, h('a', { href: '#/hangul' }, '한글'), h('a', { href: '#/kana' }, '가나'), h('a', { href: '#/kanji' }, '한자'), h('a', { href: '#/words' }, '낱말'), h('a', { href: '#/spelling' }, '맞춤법'), h('a', { href: '#/review' }, '오답'), h('a', { href: '#/parent' }, '보호자'), toggle('furigana', 'ふりがな'), toggle('big', '큰 글씨')));
apply();
window.addEventListener('progress', () => {
  document.querySelectorAll('[data-stars]').forEach((el) => { el.textContent = `★${stars(el.dataset.stars)}/5`; });
  document.querySelectorAll('[data-part]').forEach((el) => el.classList.toggle('done', Boolean(progress(el.dataset.unit)[el.dataset.part])));
});

const subjectOf = (id = '') => data.units.find((u) => u.id === id)?.subject;
const needs = (page, a, b) => {
  if (page === 'review') return [...new Set(wrongKeys(data).map(([id]) => subjectOf(id)))].map(loadUnits);
  const kanji = (grade) => [loadKanji(grade), loadStrokes(`kanji-g${grade}`)];
  if (page === 'kana' && a) return [loadStrokes('kana')];
  if (page === 'kanji') return data.kanji.some((g) => g.grade === stepOf(a)) ? kanji(stepOf(a)) : [];
  if (page === 'words') return data.words.some((g) => g.grade === stepOf(a)) ? [loadWords(stepOf(a))] : [];
  if (page === 'spelling') return data.spelling.some((g) => g.grade === stepOf(a)) ? [loadSpelling(stepOf(a))] : [];
  if (page === 'today') return [loadStrokes('kana'), ...kanjiGrades(data, [...due('r'), ...due('w')]).flatMap(kanji), ...wordGrades(data, due('v')).map(loadWords), ...spellingGrades(data, due('s')).map(loadSpelling)];
  if (page === 'check') return data.subjects.filter((s) => s.id === a).flatMap((s) => [loadTitles(s.grade), loadUnits(s.id)]);
  if (page === 'parent') return gradesIn(data).map(loadTitles);
  if (page === 's') return data.subjects.filter((s) => s.id === a).map((s) => loadTitles(s.grade));
  if (!Object.hasOwn(views, page)) return [loadTitles(state.settings.grade)];
  const subject = page === 'u' && subjectOf(a);
  if (!subject) return [];
  return b === 'kanji' ? [loadUnits(subject), ...data.kanji.map(({ grade }) => loadStrokes(`kanji-g${grade}`)), loadStrokes('rest')] : [loadUnits(subject)];
};
const views = { u: unitPage, s: subjectPage, ...basics, kanji: kanjiPage, words: wordsPage, spelling: spellingPage, today: todayPage, check: checkPage, review, parent };

async function render({ focus = false } = {}) {
  const hash = location.hash;
  const [page, a, b] = hash.replace(/^#\/?/, '').split('/');
  stop();
  app.classList.remove('covered');
  let view;
  try {
    const waiting = needs(page, a, b);
    if (waiting.length) await Promise.all(waiting);
    if (hash !== location.hash) return;
    view = (views[page] ?? home)(data, a, b);
  } catch {
    if (hash !== location.hash) return;
    view = h('div', null, h('h1', null, '교재를 불러오지 못했어요'), h('p', null, '인터넷 연결을 확인하고 다시 눌러 주세요.'), h('button', { class: 'btn', onclick: () => location.reload() }, '다시 불러오기'));
  }
  app.replaceChildren(view);
  app.dataset.route = hash;
  const title = app.querySelector('h1');
  document.title = `${title.textContent} | 두 나라 배움터`;
  title.tabIndex = -1;
  app.querySelector('.tabs [aria-current]')?.scrollIntoView({ inline: 'center' });
  window.scrollTo(0, 0);
  if (focus) title.focus({ preventScroll: true });
}
window.addEventListener('hashchange', () => render({ focus: true }));
// 다른 탭에서 저장해도, 풀던 문제나 쓰던 글씨가 있는 화면은 처음으로 되돌리지 않습니다.
const BUSY = /^#\/(?:check|today|kanji|kana|hangul|words|spelling)\b/;
onOtherTab(() => { apply(); if (!BUSY.test(location.hash)) render(); });
render();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    const registration = await navigator.serviceWorker.register('sw.js');
    if (!registration.waiting) return;
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    registration.waiting.postMessage('activate');
  });
}
