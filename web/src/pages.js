import { h, ja } from './ui.js';
import { state, stars, replace, reset, touchToday } from './store.js';
import { speak } from './speech.js';
import { pad, strokeView, jamoParts } from './strokes.js';
import { question, wrongItems, wrongKeys } from './quiz.js';
import { soundKey } from './text.js';

const shuffled = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);

const meter = (value, max) => h('span', { class: 'meter', role: 'img', 'aria-label': `${max} 중 ${value}` }, h('i', { style: `width:${max ? (value / max) * 100 : 0}%` }));

export function home(data) {
  const total = data.units.reduce((n, u) => n + stars(u.id), 0);
  const next = data.units.filter((u) => stars(u.id) < 5).sort((a, b) => a.week - b.week)[0];
  return h('div', null,
    h('h1', null, '오늘도 한 걸음'),
    h('p', { class: 'sub' }, `공부한 날 ${state.days.length}일 · 모은 별 ${total}개 · 다시 풀 문제 ${wrongKeys(data).length}개`),
    next ? h('a', { class: 'hero', href: `#/u/${next.id}/read` }, h('small', null, '이어서 하기'), h('b', null, `${data.subjects.find((s) => s.id === next.subject).ko} ${next.week}주 · ${next.title}`)) : null,
    h('a', { class: 'hero hangul', href: '#/hangul' }, h('small', null, '읽기가 어려우면 여기부터'), h('b', null, `한글 기초 다지기 · ${Object.keys(state.hangul).length}/${data.hangul.length}`)),
    h('div', { class: 'subjects' }, data.subjects.map((s) => {
      const list = data.units.filter((u) => u.subject === s.id);
      return h('a', { class: 'subject tinted', href: `#/s/${s.id}`, style: `--c:${s.color};--tint:${s.soft}` },
        h('b', null, s.ko), ja(s.ja), meter(list.reduce((n, u) => n + stars(u.id), 0), list.length * 5));
    })));
}

export function subjectPage(data, id) {
  const s = data.subjects.find((x) => x.id === id);
  if (!s) return home(data);
  return h('div', { class: 'tinted', style: `--c:${s.color};--tint:${s.soft}` }, h('h1', null, `${s.ko} `, ja(s.ja)),
    h('ol', { class: 'units' }, data.units.filter((u) => u.subject === id).map((u) => h('li', null, h('a', { href: `#/u/${u.id}/read` },
      h('span', { class: 'week' }, `${u.week}주`), h('span', { class: 'name' }, h('b', null, u.title), h('small', null, ja(u.titleJa))),
      h('span', { class: 'star', role: 'img', 'aria-label': `별 ${stars(u.id)}개` }, '★'.repeat(stars(u.id)) + '☆'.repeat(5 - stars(u.id))))))));
}

export function hangulList(data) {
  return h('div', null, h('h1', null, '한글 기초 다지기'), h('p', { class: 'sub' }, '획순을 보고, 낱말을 듣고, 따라 쓰고, 듣기 문제를 풉니다.'),
    h('ol', { class: 'units' }, data.hangul.map((l, i) => h('li', null, h('a', { href: `#/hangul/${l.id}` },
      h('span', { class: 'week' }, `${i + 1}`), h('span', { class: 'name' }, h('b', null, l.title), h('small', null, l.words.map((w) => w[0]).join(' · '))),
      state.hangul[l.id] ? h('span', { class: 'star', role: 'img', 'aria-label': '마쳤어요' }, '✔') : null)))));
}

export function hangulLesson(data, id) {
  const i = data.hangul.findIndex((l) => l.id === id);
  const l = data.hangul[i];
  if (!l) return hangulList(data);
  const stage = h('div', { class: 'card stage' });
  const picks = h('div', { class: 'row kanji-picks' }, l.letters.map((c) => h('button', { class: 'kanji', onclick: (e) => {
    stage.replaceChildren(strokeView(jamoParts(c), c), pad(c.repeat(4), { cols: 4 }));
    picks.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.currentTarget));
    stage.querySelector('button').click();
  } }, c)));
  if (l.letters.length) queueMicrotask(() => picks.firstChild.click());

  const game = h('div', { class: 'card' });
  let score = 0;
  let round = 0;
  let order = shuffled(l.words.map((w) => w[0]));
  const play = () => {
    if (round === order.length) {
      if (score >= order.length - 1) { state.hangul[l.id] = true; touchToday(); }
      game.replaceChildren(h('p', { class: 'score' }, `${order.length}개 중 ${score}개 맞혔어요.`), h('button', { class: 'btn', onclick: () => { score = 0; round = 0; order = shuffled(order); play(); } }, '다시 하기'));
      return;
    }
    const word = order[round];
    const options = shuffled([word, ...shuffled(order.filter((w) => soundKey(w) !== soundKey(word))).slice(0, 3)]);
    const note = h('p', { class: 'feedback', 'aria-live': 'polite' });
    game.replaceChildren(h('p', { class: 'q' }, `듣고 고르기 ${round + 1}/${order.length}`), h('button', { class: 'btn', onclick: () => speak(word, 'ko-KR') }, '🔊 듣기'),
      h('div', { class: 'answers' }, options.map((o) => h('button', { class: 'choice', onclick: (e) => {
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
  const next = data.hangul[i + 1];
  return h('div', null, h('nav', { class: 'crumb' }, h('a', { href: '#/hangul' }, '← 한글 기초'), h('span', null, `${i + 1}/${data.hangul.length}`)),
    h('h1', null, l.title), h('p', { class: 'goal' }, l.tip),
    l.letters.length ? [h('h2', null, '획순'), picks, stage] : null,
    h('h2', null, '낱말'), h('div', { class: 'cards' }, l.words.map(([ko, jp]) => h('div', { class: 'card word' },
      h('button', { class: 'bigword', onclick: () => speak(ko, 'ko-KR') }, ko), h('span', null, ja(jp)), h('details', null, h('summary', null, '따라 쓰기'), pad(ko.repeat(2), { cols: [...ko].length }))))),
    h('h2', null, '문장 읽기'), h('div', { class: 'card' }, l.sentences.map((s) => h('div', null, h('button', { class: 'sentence', onclick: () => speak(s, 'ko-KR') }, s), pad(s, { cols: 10 })))),
    h('h2', null, '듣기 놀이'), game,
    next ? h('p', null, h('a', { class: 'btn', href: `#/hangul/${next.id}` }, `다음: ${next.title} →`)) : null);
}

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
    return h('div', null, h('p', { class: 'hint' }, `${data.subjects.find((s) => s.id === u.subject).ko} ${u.week}주 · ${u.title}`), slot);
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
  const pdfs = [['hangul', '한글 기초'], ...data.subjects.map((s) => [s.id, s.ko]),
    ...Array.from({ length: 16 }, (_, i) => [`week-${String(i + 1).padStart(2, '0')}`, `${i + 1}주 여섯 과목`])];
  return h('div', null, h('h1', null, '보호자 페이지'),
    h('div', { class: 'card' }, h('h2', null, '과목별 진도'), data.subjects.map((s) => {
      const list = data.units.filter((u) => u.subject === s.id);
      const done = list.filter((u) => stars(u.id) === 5).length;
      return h('div', { class: 'row between' }, h('span', null, s.ko), meter(done, list.length), h('span', null, `${done}/${list.length} 단원 완료`));
    })),
    h('div', { class: 'card' }, h('h2', null, '아이가 쓴 글'), written.length ? written.slice(-40).reverse().map(([u, t]) => h('p', null, h('small', null, `${u.title} `), t)) : h('p', { class: 'hint' }, '아직 없습니다.')),
    h('div', { class: 'card' }, h('h2', null, '인쇄용 PDF'), h('p', { class: 'hint' }, 'A4, 배율 100%로 인쇄합니다. 인터넷에 연결되어 있어야 열립니다.'),
      pdfs.map(([file, label]) => h('p', null, h('a', { href: `pdf/${file}-workbook.pdf` }, `${label} 학습지`), file === 'hangul' ? null : [' · ', h('a', { href: `pdf/${file}-answers.pdf` }, '정답')]))),
    h('div', { class: 'card' }, h('h2', null, '기록 옮기기'), h('p', { class: 'hint' }, '기록은 이 기기의 이 브라우저에만 저장됩니다. 아이패드에서는 공유 버튼의 "홈 화면에 추가"로 설치해 쓰세요. 설치하지 않고 7일 넘게 쓰지 않으면 Safari가 기록을 지울 수 있습니다.'),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => {
        const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' })), download: 'study-record.json' });
        a.click();
        // Safari는 클릭한 뒤에 주소를 읽어서 바로 해제하면 내려받기가 실패합니다.
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      } }, '내보내기'), h('label', null, '가져오기 ', file),
      h('button', { class: 'btn ghost', onclick: () => { if (confirm('학습 기록을 모두 지울까요?')) { reset(); location.reload(); } } }, '기록 지우기'))),
    h('div', { class: 'card' }, h('h2', null, '출처와 라이선스'),
      h('p', { class: 'hint' }, '한자 획순은 Ulrich Apel의 ', h('a', { href: 'https://kanjivg.tagaini.net' }, 'KanjiVG'), ' 데이터(', h('a', { href: 'https://creativecommons.org/licenses/by-sa/3.0/' }, 'CC BY-SA 3.0'), ')를 추려 썼습니다. 글꼴은 Gowun Dodum과 Klee One(', h('a', { href: 'https://openfontlicense.org' }, 'SIL Open Font License 1.1'), ')에서 쓰는 글자만 추렸습니다. 원고와 코드는 ', h('a', { href: 'https://github.com/Hwemo-Chung/forKids' }, 'GitHub'), '에 있습니다.')));
}
