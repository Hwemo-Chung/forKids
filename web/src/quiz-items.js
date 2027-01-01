import { h, shuffled } from './ui.js';
import { drawSvg, figureUrl, svgUrl } from './figures.js';

export const figureElement = (figure) => h('figure', { class: 'lesson-figure' }, h('img', { src: figureUrl(figure), alt: figure.alt }));

export function orderEditor(question, submit) {
  const selected = [];
  const list = h('ol', { class: 'order-selected', 'aria-label': '정한 순서', 'aria-live': 'polite' });
  const status = h('p', { class: 'hint', 'aria-live': 'polite' }, '항목을 누르면 차례에 놓입니다. 놓은 항목을 다시 누르면 뺄 수 있습니다.');
  const buttons = shuffled(question.items).map((item) => h('button', { class: 'choice order-choice', 'aria-label': `항목을 순서로 놓기: ${item}`, onclick: () => {
    const at = selected.indexOf(item);
    if (at < 0) selected.push(item);
    else selected.splice(at, 1);
    update();
  } }, item));
  const choices = h('div', { class: 'answers', role: 'group', 'aria-label': '순서대로 고를 항목' }, buttons);
  const undo = h('button', { class: 'btn small ghost', disabled: true, onclick: () => { selected.pop(); update(); } }, '한 항목 되돌리기');
  const clear = h('button', { class: 'btn small ghost', disabled: true, onclick: () => { selected.length = 0; update(); } }, '모두 다시 놓기');
  const check = h('button', { class: 'btn', disabled: true, onclick: () => submit([...selected]) }, '정답 확인');
  function update() {
    list.replaceChildren(...selected.map((item, i) => h('li', null, `${i + 1}. ${item} `, h('button', { class: 'btn small ghost', 'aria-label': `${i + 1}번에서 빼기: ${item}`, onclick: () => { selected.splice(i, 1); update(); } }, '빼기'))));
    buttons.forEach((button) => {
      const chosen = selected.includes(button.textContent);
      button.setAttribute('aria-pressed', String(chosen));
      button.classList.toggle('selected', chosen);
    });
    undo.disabled = selected.length === 0;
    clear.disabled = selected.length === 0;
    check.disabled = selected.length !== question.items.length;
    if (selected.length) status.textContent = `${selected.length}개를 놓았어요. 다시 누르거나 빼기 단추로 고칠 수 있어요.`;
    else status.textContent = '항목을 누르면 차례에 놓입니다. 놓은 항목을 다시 누르면 뺄 수 있습니다.';
  }
  update();
  return h('div', { class: 'order-editor' }, status, list, h('div', { class: 'row' }, undo, clear), choices, check);
}

export function drawEditor(question, submit) {
  const { columns, rows } = question.grid;
  const unit = 32;
  const pad = 24;
  const width = columns * unit + pad * 2;
  const height = rows * unit + pad * 2;
  const points = [];
  const history = [];
  let closed = false;
  const image = h('img', { class: 'draw-image', src: svgUrl(drawSvg(question)), alt: question.alt });
  const controls = new Map();
  const board = h('div', { class: 'draw-board', role: 'group', 'aria-label': question.alt, style: `width:${width}px;aspect-ratio:${width}/${height}` }, image);
  const focusAt = (x, y) => controls.get(`${x},${y}`)?.focus();
  const pointButtons = Array.from({ length: (columns + 1) * (rows + 1) }, (_, i) => {
    const x = i % (columns + 1);
    const y = Math.floor(i / (columns + 1));
    const button = h('button', { class: 'draw-point', type: 'button', 'aria-label': `점 ${x}, ${y}`, 'aria-pressed': 'false', tabindex: i === 0 ? '0' : '-1',
      style: `left:${((pad + x * unit) / width) * 100}%;top:${((pad + (rows - y) * unit) / height) * 100}%`,
      onclick: () => {
        if (closed || points.some((p) => p[0] === x && p[1] === y)) return;
        history.push({ points: points.map((p) => [...p]), closed });
        points.push([x, y]);
        update();
        const next = [[x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1]].find(([nx, ny]) => nx >= 0 && nx <= columns && ny >= 0 && ny <= rows && !points.some((p) => p[0] === nx && p[1] === ny));
        if (next) focusAt(...next);
      },
      onfocus: (event) => { pointButtons.forEach((p) => { p.tabIndex = -1; }); event.currentTarget.tabIndex = 0; },
      onkeydown: (event) => {
        const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
        if (direction) {
          let [nx, ny] = [x + direction[0], y + direction[1]];
          while (nx >= 0 && nx <= columns && ny >= 0 && ny <= rows) {
            const next = controls.get(`${nx},${ny}`);
            if (!next.disabled) {
              event.preventDefault();
              next.focus();
              break;
            }
            nx += direction[0];
            ny += direction[1];
          }
        }
      },
    }, h('span', { 'aria-hidden': 'true' }));
    controls.set(`${x},${y}`, button);
    return button;
  });
  const layer = h('div', { class: 'draw-points', role: 'group', 'aria-label': '도형의 꼭짓점 고르기' }, pointButtons);
  board.append(layer);
  const status = h('p', { class: 'hint', 'aria-live': 'polite' }, `꼭짓점을 차례로 고르세요. ${question.alt}`);
  const undo = h('button', { class: 'btn small ghost', disabled: true, onclick: () => {
    const prior = history.pop();
    if (prior) { points.splice(0, points.length, ...prior.points); closed = prior.closed; update(); }
  } }, '한 점 되돌리기');
  const clear = h('button', { class: 'btn small ghost', disabled: true, onclick: () => {
    points.length = 0;
    history.length = 0;
    closed = false;
    update();
    focusAt(0, 0);
  } }, '도형 지우기');
  const close = h('button', { class: 'btn small ghost', disabled: true, onclick: () => {
    history.push({ points: points.map((p) => [...p]), closed });
    closed = true;
    update();
  } }, '도형 닫기');
  const check = h('button', { class: 'btn', disabled: true, onclick: () => submit(points.map((p) => [...p])) }, '정답 확인');
  function update() {
    image.src = svgUrl(drawSvg(question, { draft: points, closed }));
    for (const [key, button] of controls) {
      const [x, y] = key.split(',').map(Number);
      const selected = points.some((p) => p[0] === x && p[1] === y);
      button.disabled = closed || selected;
      button.setAttribute('aria-pressed', String(selected));
    }
    undo.disabled = history.length === 0;
    clear.disabled = points.length === 0;
    close.disabled = closed || points.length < 3;
    check.disabled = !closed;
    status.textContent = closed ? `${points.length}개 꼭짓점으로 도형을 닫았어요. 모양을 확인하고 정답을 눌러요.` : `${points.length}개 꼭짓점을 골랐어요. 화살표 키로 점을 옮기고, 도형 닫기를 누르세요.`;
  }
  update();
  return h('div', { class: 'draw-editor' }, status, h('div', { class: 'draw-scroll' }, board), h('div', { class: 'row' }, undo, clear, close, check));
}
