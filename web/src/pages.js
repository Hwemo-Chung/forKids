import { h, ja, shuffled } from './ui.js';
import { state, save, stars, replace, reset, touchToday, due, known } from './store.js';
import { roleOf } from './shape.js';
import { question, wrongItems, wrongKeys } from './quiz.js';
import { books } from './books.js';

const meter = (value, max) => h('span', { class: 'meter', role: 'img', 'aria-label': `${max} 중 ${value}` }, h('i', { style: `width:${max ? (value / max) * 100 : 0}%` }));

export const gradesIn = (data) => [...new Set(data.subjects.map((s) => s.grade))];
function gradePicker(data) {
  const grades = gradesIn(data);
  if (grades.length < 2) return null;
  return h('div', { class: 'row grades', role: 'group', 'aria-label': '학년 고르기' }, grades.map((g) => h('button', { class: 'btn small ghost', 'aria-pressed': String(g === state.settings.grade), onclick: () => {
    state.settings.grade = g;
    save();
    window.dispatchEvent(new Event('hashchange'));
  } }, `${g}학년 ${roleOf(g)}`)));
}

export function home(data) {
  const subjects = data.subjects.filter((s) => s.grade === state.settings.grade);
  const total = data.units.reduce((n, u) => n + stars(u.id), 0);
  const next = data.units.filter((u) => subjects.some((s) => s.id === u.subject) && stars(u.id) < 5).sort((a, b) => a.week - b.week)[0];
  const again = due('r').length + due('w').length + due('v').length + due('s').length;
  const kanji = data.kanji.flatMap((g) => g.steps.flatMap(([, chars]) => [...chars]));
  const words = data.words.flatMap((g) => g.steps.flatMap(([, list]) => list));
  const spellings = data.spelling.flatMap((g) => g.steps.map((_, i) => `g${g.grade}-${String(i + 1).padStart(2, '0')}`));
  return h('div', null,
    h('h1', null, '오늘도 한 걸음'),
    h('p', { class: 'sub' }, `공부한 날 ${state.days.length}일 · 모은 별 ${total}개 · 다시 풀 문제 ${wrongKeys(data).length}개`),
    gradePicker(data),
    next ? h('a', { class: 'hero', href: `#/u/${next.id}/read` }, h('small', null, '이어서 하기'), h('b', null, `${data.subjects.find((s) => s.id === next.subject).ko} ${next.week}주 · ${next.title}`)) : null,
    again ? h('a', { class: 'hero again', href: '#/today' }, h('small', null, '잊기 전에 다시'), h('b', null, `오늘의 연습 · ${again}개`)) : null,
    h('div', { class: 'bases' }, [
      ['hangul', '한글', '글씨 · 읽기 · 외우기', data.hangul.length, Object.keys(state.hangul).length],
      ['kana', '가나', '글씨 · 읽기 · 외우기', data.kana.length, Object.keys(state.kana).length],
      ['kanji', '한자', '글씨 · 읽기 · 외우기', kanji.length, kanji.filter((c) => known(`r:${c}`)).length],
      ['words', '낱말', '뜻 · 예문 · 쓰기', words.length, words.filter((w) => known(`v:${w}`)).length],
      ['spelling', '맞춤법', '규칙 · 고르기 · 받아쓰기', spellings.length, spellings.filter((s) => known(`s:${s}`)).length],
    ].map(([page, name, sub, all, done]) => h('a', { class: 'hero hangul', href: `#/${page}` }, h('small', null, sub), h('b', null, `${name} ${done}/${all}`)))),
    h('div', { class: 'subjects' }, subjects.map((s) => {
      const list = data.units.filter((u) => u.subject === s.id);
      return h('a', { class: 'subject tinted', href: `#/s/${s.id}`, style: `--c:${s.color};--tint:${s.soft}` },
        h('b', null, s.ko), ja(s.ja), meter(list.reduce((n, u) => n + stars(u.id), 0), list.length * 5));
    })));
}

// 복습 과정은 앞 단원을 되짚는 문항으로 먼저 확인하고 필요한 주부터 시작합니다.
const CHECKS = 10;
const hasCheck = (id) => /^g[12]-(?:korean|writing)$/.test(id);
function checkCard(id) {
  if (!hasCheck(id)) return null;
  const last = state.checks[id];
  return h('div', { class: 'card' }, h('p', null, last ? `지난 확인: ${last.total}문제 중 ${last.right}개. ${last.week ? `${last.week}주부터 복습하면 좋아요.` : '다 알고 있어요. 다음 과정으로 넘어가도 돼요.'}` : '이미 배운 내용이에요. 먼저 열 문제를 풀면 어디부터 복습할지 알려 줘요.'),
    h('div', { class: 'row' }, h('a', { class: 'btn', href: `#/check/${id}`, onclick: () => {
      // 결과 화면에서는 주소가 같아서 화면이 저절로 바뀌지 않습니다.
      if (location.hash === `#/check/${id}`) window.dispatchEvent(new Event('hashchange'));
    } }, last ? '다시 확인하기' : '먼저 확인하기'), last?.week ? h('a', { class: 'btn ghost', href: `#/u/${id}-${String(last.week).padStart(2, '0')}/read` }, `${last.week}주로 가기`) : null));
}
export function checkPage(data, id) {
  const pool = data.units.filter((u) => u.subject === id).flatMap((u) => u.quiz.map((q, i) => ({ u, q, key: `${u.id}:${i}` })).filter((x) => x.q.q.startsWith('되짚기: ')));
  if (!hasCheck(id) || pool.length < CHECKS) return subjectPage(data, id);
  const size = pool.length / CHECKS;
  const list = Array.from({ length: CHECKS }, (_, i) => shuffled(pool.slice(Math.floor(i * size), Math.floor((i + 1) * size)))[0]);
  const missed = [];
  const box = h('div');
  const show = (i) => {
    if (i === CHECKS) {
      // 되짚는 문항은 두 주에서 여섯 주 앞의 내용을 묻습니다.
      const week = missed.length ? Math.max(1, Math.min(...missed) - 4) : null;
      state.checks[id] = { right: CHECKS - missed.length, total: CHECKS, week };
      touchToday();
      box.replaceChildren(h('p', { class: 'score' }, `${CHECKS}문제 중 ${CHECKS - missed.length}개 맞혔어요.`), checkCard(id));
      return;
    }
    const { u, q, key } = list[i];
    box.replaceChildren(h('p', { class: 'hint' }, `${i + 1} / ${CHECKS}`), question({ ...q, q: q.q.replace('되짚기: ', '') }, key, (ok, changed) => {
      if (changed) { missed.pop(); return; }
      if (!ok) missed.push(u.week);
      const next = h('button', { class: 'btn', onclick: () => show(i + 1) }, i + 1 < CHECKS ? '다음' : '결과 보기');
      box.append(next);
      next.focus({ preventScroll: true });
    }));
  };
  show(0);
  const s = data.subjects.find((x) => x.id === id);
  return h('div', { class: 'tinted', style: `--c:${s.color};--tint:${s.soft}` }, h('nav', { class: 'crumb' }, h('a', { href: `#/s/${id}` }, `← ${s.grade}학년 ${s.ko}`)), h('h1', null, '어디부터 복습할까요?'), box);
}

export function subjectPage(data, id) {
  const s = data.subjects.find((x) => x.id === id);
  if (!s) return h('div', null, h('h1', null, '없는 과목입니다'), h('a', { href: '#/' }, '처음으로'));
  return h('div', { class: 'tinted', style: `--c:${s.color};--tint:${s.soft}` }, h('h1', null, `${s.grade}학년 ${s.ko} `, ja(s.ja)), checkCard(id),
    h('ol', { class: 'units' }, data.units.filter((u) => u.subject === id).map((u) => h('li', null, h('a', { href: `#/u/${u.id}/read` },
      h('span', { class: 'week' }, `${u.week}주`), h('span', { class: 'name' }, h('b', null, u.title), h('small', null, ja(u.titleJa))),
      h('span', { class: 'star', role: 'img', 'aria-label': `별 ${stars(u.id)}개` }, '★'.repeat(stars(u.id)) + '☆'.repeat(5 - stars(u.id))))))));
}

const placeOf = (data, u) => {
  const s = data.subjects.find((x) => x.id === u.subject);
  return `${s.grade}학년 ${s.ko} ${u.week}주 · ${u.title}`;
};

export function review(data) {
  const items = wrongItems(data);
  const sub = h('p', { class: 'sub', 'aria-live': 'polite' });
  const count = () => {
    const n = wrongKeys(data).length;
    sub.textContent = n ? `다시 풀 문제 ${n}개. 맞히면 목록에서 빠집니다.` : '다시 풀 문제가 없어요.';
  };
  count();
  return h('div', null, h('h1', null, '오답 노트'), sub, items.map(({ u, q, key }) => {
    const slot = h('div');
    const ask = () => slot.replaceChildren(question(q, key, (ok) => {
      touchToday();
      count();
      if (!ok) slot.firstChild.append(h('button', { class: 'btn small', onclick: ask }, '다시 풀기'));
    }));
    ask();
    return h('div', null, h('p', { class: 'hint' }, placeOf(data, u)), slot);
  }));
}

export function parent(data) {
  const written = data.units.flatMap((u) => Object.values(state.units[u.id]?.writes ?? {}).concat(Object.values(state.units[u.id]?.answers ?? {})).filter((t) => t.trim()).map((t) => [u, t]));
  const file = h('input', { type: 'file', accept: 'application/json', onchange: async () => {
    if (!file.files.length) return;
    try {
      replace(JSON.parse(await file.files[0].text()));
      location.reload();
    } catch (e) { alert(`불러오지 못했습니다: ${e.message}`); file.value = ''; }
  } });
  const pdfs = books(data.subjects, data.units);
  const pdf = (file, kind, label) => h('a', { href: `pdf/${file}-${kind}.pdf` }, label);
  return h('div', null, h('h1', null, '보호자 페이지'),
    h('div', { class: 'card' }, h('h2', null, '과목별 진도'), data.subjects.map((s) => {
      const list = data.units.filter((u) => u.subject === s.id);
      const done = list.filter((u) => stars(u.id) === 5).length;
      return h('div', { class: 'row between' }, h('span', null, `${s.grade}학년 ${s.ko}`), meter(done, list.length), h('span', null, `${done}/${list.length} 단원 완료`));
    })),
    h('div', { class: 'card' }, h('h2', null, '아이가 쓴 글'), written.length ? written.slice(-40).reverse().map(([u, t]) => h('p', null, h('small', null, `${u.title} `), t)) : h('p', { class: 'hint' }, '아직 없습니다.')),
    h('div', { class: 'card' }, h('h2', null, '인쇄용 PDF'), h('p', { class: 'hint' }, 'A4, 배율 100%로 인쇄합니다. 인터넷에 연결되어 있어야 열립니다.'),
      h('p', null, pdf('hangul', 'workbook', '한글 기초 학습지'), ' · ', pdf('kana', 'workbook', '가나 기초 학습지')),
      data.kanji.map(({ grade }) => h('p', null, pdf(`kanji-g${grade}`, 'workbook', `${grade}학년 한자 학습지`))),
      data.words.map(({ grade }) => h('p', null, pdf(`words-g${grade}`, 'workbook', `${grade}학년 낱말 학습지`), ' · ', pdf(`words-g${grade}`, 'answers', '정답'))),
      data.spelling.map(({ grade }) => h('p', null, pdf(`spelling-g${grade}`, 'workbook', `${grade}학년 맞춤법 학습지`), ' · ', pdf(`spelling-g${grade}`, 'answers', '정답'))),
      gradesIn(data).map((g) => h('details', null, h('summary', null, `${g}학년`), pdfs.filter((b) => b.grade === g).map(({ file, label }) => h('p', null, pdf(file, 'workbook', `${label} 학습지`), ' · ', pdf(file, 'answers', '정답')))))),
    h('div', { class: 'card' }, h('h2', null, '기록 옮기기'), h('p', { class: 'hint' }, '기록은 이 기기의 이 브라우저에만 저장됩니다. 아이패드에서는 공유 버튼의 "홈 화면에 추가"로 설치해 쓰세요. 설치하지 않고 7일 넘게 쓰지 않으면 Safari가 기록을 지울 수 있습니다.'),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => {
        const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' })), download: 'study-record.json' });
        a.click();
        // Safari는 클릭한 뒤에 주소를 읽어서 바로 해제하면 내려받기가 실패합니다.
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      } }, '내보내기'), h('label', null, '가져오기 ', file),
      h('button', { class: 'btn ghost', onclick: () => { if (confirm('학습 기록을 모두 지울까요?')) { reset(); location.reload(); } } }, '기록 지우기'))),
    h('div', { class: 'card' }, h('h2', null, '출처와 라이선스'),
      h('p', { class: 'hint' }, '한자 획순은 Ulrich Apel의 ', h('a', { href: 'https://kanjivg.tagaini.net' }, 'KanjiVG'), ' 데이터(', h('a', { href: 'https://creativecommons.org/licenses/by-sa/3.0/' }, 'CC BY-SA 3.0'), ')를 추려 썼습니다. 낱말 목록은 국립국어원 「한국어 학습용 어휘 선정 결과 보고서」(2003, 공공누리 제1유형)에서 뽑아 뜻풀이와 예문을 새로 썼습니다. 글꼴은 Gowun Dodum과 Klee One(', h('a', { href: 'https://openfontlicense.org' }, 'SIL Open Font License 1.1'), ')에서 쓰는 글자만 추렸습니다. 원고와 코드는 ', h('a', { href: 'https://github.com/Hwemo-Chung/forKids' }, 'GitHub'), '에 있습니다.')));
}
