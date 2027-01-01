import { unitPage } from '../src/unit.js';
import { review } from '../src/pages.js';
import { parseFigure } from '../src/figures.js';
import { replace, state, stars } from '../src/store.js';

const unit = {
  id: 'math-01', subject: 'math', week: 1, questions: 5, title: '그림과 순서', titleJa: 'さんすう', goal: '자료를 읽고 차례대로 생각해요.',
  text: ['우리 반이 학교에 오는 방법을 살펴봐요.'], ja: ['学校《がっこう》へ 行《い》きます。'], terms: [], read: [], write: [], dict: [],
  figures: [parseFigure(['bar', '버스 4, 걷기 3, 자전거 2', '우리 반이 학교에 오는 방법을 나타낸 막대그래프예요.'])],
  quiz: [
    { type: 'choice', q: '2+3은 얼마인가요?', options: ['4', '5', '6', '7'], answer: '5', why: '2에 3을 더해요.' },
    { type: 'short', q: '가장 큰 조각은 무엇인가요?', answers: ['사과'], why: '원그래프에서 가장 큰 조각이에요.', figure: parseFigure(['pie', '사과 50, 배 30, 귤 20', '사과 50%, 배 30%, 귤 20%를 나타낸 원그래프예요.']) },
    { type: 'blank', q: '2+___=5', answers: ['3'], why: '2에 3을 더해요.' },
    { type: 'order', q: '실험 차례대로 놓으세요.', items: ['물을 붓는다', '소금을 넣는다', '젓는다', '녹는지 본다'], answer: ['물을 붓는다', '소금을 넣는다', '젓는다', '녹는지 본다'], why: '차례대로 해요.' },
    { type: 'draw', q: '선대칭이 되도록 나머지 반을 그리세요.', grid: { columns: 10, rows: 8 }, given: [[[5, 0], [2, 0], [2, 4], [5, 6]]], answer: [[5, 0], [8, 0], [8, 4], [5, 6]], alt: '모눈에서 왼쪽 도형과 대칭인 오른쪽 도형을 그려요.', why: '축의 양쪽 모양이 같아요.' },
  ],
};
const data = {
  subjects: [{ id: 'math', grade: 3, ko: '수학', color: '#1d4ed8', soft: '#eaf1ff' }],
  units: [unit],
};
const app = document.querySelector('#app');
window.fixture = { data, unit, state: () => state, stars: () => stars(unit.id), replace: (value) => replace(value) };
window.showUnit = (tab) => app.replaceChildren(unitPage(data, unit.id, tab));
window.showReview = () => app.replaceChildren(review(data));
window.showUnit('read');
