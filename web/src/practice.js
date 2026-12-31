import { h } from './ui.js';
import { mark } from './store.js';
import { judge, lookalikes } from './hand.js';
import { CELL, pad, strokeView } from './strokes.js';

const STAGES = ['따라 쓰기', '보고 쓰기', '가리고 쓰기'];
const toModel = (stroke, col = 0, row = 0) => stroke.map(([x, y]) => [((x - col * CELL) / CELL) * 109, ((y - row * CELL) / CELL) * 109]);

// 본보기를 덮어 가며 세 단계로 쓰고, 마지막 단계의 결과만 외운 것으로 기록합니다.
export function practice(c, { paths, strokes, lang = 'ko', cue = null, from = 0, remember = true, onEnd } = {}) {
  const root = h('div', { class: 'practice' });
  const start = (stage) => {
    // 가리고 쓰는 동안에는 화면에 보이는 답(answer)도 가립니다.
    document.getElementById('app').classList.toggle('covered', stage === 2);
    let peeked = false;
    const board = pad(stage ? ' ' : c, { cols: 1, lang, size: 280 });
    const note = h('p', { class: 'feedback', 'aria-live': 'polite' });
    const next = h('div', { class: 'row' });
    const check = h('button', { class: 'btn', onclick: () => {
      if (!board.ink().length) { note.textContent = '먼저 칸에 써 보세요.'; return; }
      const { ok, stars, notes } = judge(c, board.ink().map((s) => toModel(s)), paths, lookalikes(c, strokes));
      board.reveal([[paths, 0, 0]]);
      check.disabled = true;
      if (stage === 2 && remember) mark(`w:${c}`, ok && !peeked);
      note.className = `feedback ${ok ? 'good' : 'bad'}`;
      note.textContent = `${ok ? `${'★'.repeat(stars)} 잘 썼어요.` : '다시 써 볼까요?'} ${notes.join(' ')}${ok && peeked ? ' 보고 썼으니 오늘 한 번 더 써 봐요.' : ''}`;
      next.replaceChildren(h('button', { class: 'btn small ghost', onclick: () => start(stage) }, '다시 쓰기'),
        ok && stage < 2 ? h('button', { class: 'btn small', onclick: () => start(stage + 1) }, `다음: ${STAGES[stage + 1]}`) : '',
        stage === 2 && onEnd ? h('button', { class: 'btn small', onclick: () => onEnd(ok) }, '다음 글자') : '');
    } }, '확인');
    const peek = h('button', { class: 'btn small ghost', onclick: () => {
      peeked = true;
      peek.textContent = c;
      setTimeout(() => { peek.textContent = '잠깐 보기'; }, 2000);
    } }, '잠깐 보기');
    root.replaceChildren(h('div', { class: 'row', role: 'group', 'aria-label': '쓰기 단계' }, STAGES.map((name, i) => h('button', { class: 'btn small ghost', 'aria-pressed': String(i === stage), onclick: () => start(i) }, `${i + 1} ${name}`))),
      h('div', { class: 'stage' }, stage < 2 ? strokeView(paths, c) : h('div', { class: 'cue' }, cue, peek), board),
      h('div', { class: 'row' }, check, next), note);
  };
  start(from);
  return root;
}

// 문장을 칸마다 한 글자씩 손으로 쓰고 글자마다 확인합니다. ^는 붙여 써도 되는 자리입니다. 문장 부호와 숫자는 칸에 미리 적어 둡니다.
export const canHandWrite = (text) => /[가-힣]/.test(text);
export function handLine(text, pathsOf) {
  const letters = [...text];
  const board = pad(letters.map((c) => (c === '^' || pathsOf(c) ? ' ' : c)).join(''), { cols: 10 });
  const note = h('div', { 'aria-live': 'polite' });
  const tools = h('div', { class: 'row' });
  const cellOf = (s) => {
    const [x, y] = [0, 1].map((a) => (Math.min(...s.map((p) => p[a])) + Math.max(...s.map((p) => p[a]))) / 2);
    return Math.floor(y / CELL) * board.across + Math.floor(x / CELL);
  };
  const spot = (i) => [i % board.across, Math.floor(i / board.across)];
  const check = () => {
    if (!board.ink().length) { note.replaceChildren(h('p', null, '먼저 칸에 써 보세요.')); return; }
    const cells = Map.groupBy ? Map.groupBy(board.ink(), cellOf) : board.ink().reduce((m, s) => m.set(cellOf(s), [...(m.get(cellOf(s)) ?? []), s]), new Map());
    const look = (c, i) => (cells.has(i) ? judge(c, cells.get(i).map((s) => toModel(s, ...spot(i))), pathsOf(c), lookalikes(c)) : null);
    const faults = [];
    let asked = 0;
    // 띄어 쓰지 않았거나 더 띄어 쓴 만큼 뒤의 글자가 밀린 칸 수
    let shift = 0;
    letters.forEach((c, i) => {
      if (c === ' ' || c === '^') {
        asked++;
        if (cells.has(i + shift) && look(letters[i + 1], i + shift)?.ok) {
          if (c === ' ') faults.push({ cell: i + shift, why: `'${letters[i + 1]}' 앞에서 한 칸을 띄어 써요.` });
          shift--;
        }
        return;
      }
      if (!pathsOf(c)) { shift = 0; return; }
      asked++;
      const here = look(c, i + shift);
      if (here?.ok) return;
      if (!here && look(c, i + shift + 1)?.ok) { faults.push({ cell: i + shift, why: `'${c}' 앞은 띄어 쓰지 않아요.` }); shift++; return; }
      faults.push({ cell: i + shift, model: [pathsOf(c), ...spot(i + shift)], why: here ? `'${c}': ${here.notes[0]}` : `'${c}' 자가 빠졌어요.` });
    });
    board.reveal(faults.filter((f) => f.model).map((f) => f.model));
    note.replaceChildren(h('p', { class: faults.length ? 'bad' : 'good' }, `${asked}칸 중 ${asked - faults.length}칸을 바르게 썼어요.`), ...faults.slice(0, 3).map((f) => h('p', null, f.why)));
    const cellsToFix = new Set(faults.filter((f) => f.model).map((f) => f.cell));
    tools.replaceChildren(...(cellsToFix.size ? [h('button', { class: 'btn small ghost', onclick: () => { board.erase((s) => cellsToFix.has(cellOf(s))); tools.replaceChildren(); } }, '틀린 칸만 지우고 다시 쓰기')] : []));
  };
  return h('div', null, board, h('button', { class: 'btn small', onclick: check }, '글씨 확인'), note, tools);
}
