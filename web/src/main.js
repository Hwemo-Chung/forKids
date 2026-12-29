import '@fontsource/gowun-dodum';
import '@fontsource/klee-one/400.css';
import '@fontsource/klee-one/600.css';
import './style.css';
import { h } from './ui.js';
import { state, save } from './store.js';
import { stop } from './speech.js';
import { unitPage } from './unit.js';
import { home, subjectPage, hangulList, hangulLesson, review, parent } from './pages.js';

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
  h('nav', null, h('a', { href: '#/hangul' }, '한글'), h('a', { href: '#/review' }, '오답'), h('a', { href: '#/parent' }, '보호자'), toggle('furigana', 'ふりがな'), toggle('big', '큰 글씨')));
apply();

try {
  const res = await fetch('data/content.json');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const render = () => {
    stop();
    const [page = '', a, b] = location.hash.replace(/^#\/?/, '').split('/');
    const view = page === 'u' ? unitPage(data, a, b)
      : page === 's' ? subjectPage(data, a)
      : page === 'hangul' ? (a ? hangulLesson(data, a) : hangulList(data))
      : page === 'review' ? review(data)
      : page === 'parent' ? parent(data)
      : home(data);
    app.replaceChildren(view);
    window.scrollTo(0, 0);
  };
  window.addEventListener('hashchange', render);
  render();
} catch (e) {
  app.textContent = `교재를 불러오지 못했습니다 (${e.message}). npm run dev 로 실행해 주세요.`;
}
