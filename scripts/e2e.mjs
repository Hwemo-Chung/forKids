import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { preview } from 'vite';
import { chromium } from 'playwright';
import { ROOT, loadUnits, loadHangul, loadStrokes, loadKana, loadKanji, loadWords, loadSpelling, strokesOf, validateKanji } from './lib.mjs';
import { accepts, answerKey, dictationKey, align, hint, isCorrect, sentences, soundKey, spellings, wordAnswers } from '../web/src/text.js';
import { jamoParts, numberBox, numbersAt, pointsOn, syllablePaths } from '../web/src/strokes.js';
import { judge, lookalikes } from '../web/src/hand.js';
import { misreadings } from '../web/src/kana.js';
import { readQuestion, fillQuestion, wordQuestion } from '../web/src/ask.js';
import { books } from '../web/src/books.js';
import { SUBJECTS } from './lib.mjs';
import { untaught } from './letters.mjs';

assert.notEqual(answerKey('27'), answerKey('2.7'), '소수점을 지우면 안 됨');
assert.equal(answerKey(' 2.7. '), '2.7');
assert.equal(answerKey('２.７'), '2.7', '전각 숫자');
assert.equal(answerKey('우유'.normalize('NFD')), '우유', '풀어쓴 한글');
assert.equal(answerKey('1,000'), '1000');
assert.equal(answerKey('가연물·산소·열'), answerKey('가연물, 산소, 열'), '가운뎃점으로 나눈 답');
assert.equal(answerKey('しょうこ・りゆう。'), answerKey('しょうこ、りゆう'), '일본어 문장 부호');
assert.notEqual(answerKey('14/28'), answerKey('1428'), '분수의 빗금을 지우면 안 됨');
for (const [a, b] of [['24.0%', '24%'], ['15.70cm', '15.7cm'], ['0.0480', '0.048'], ['9.0', '9'], ['24㎤', '24cm³'], ['24cm3', '24cm³'], ['94㎠', '94cm²'], ['『삼국유사』', '삼국유사']]) assert.equal(answerKey(a), answerKey(b), `같은 값: ${a} = ${b}`);
for (const [a, b] of [['10.05', '10.5'], ['10', '1'], ['100', '1'], ['2.01', '2.1']]) assert.notEqual(answerKey(a), answerKey(b), `다른 값: ${a} ≠ ${b}`);
for (const [a, b] of [['18제곱미터', '18m²'], ['12 리터', '12L'], ['5미터', '5m'], ['78.5제곱센티미터', '78.5㎠'], ['30세제곱센티미터', '30cm³'], ['2킬로그램', '2kg'], ['60퍼센트', '60%'], ['3제곱킬로미터', '3km²']]) assert.equal(answerKey(a), answerKey(b), `단위 이름: ${a} = ${b}`);
for (const [a, b] of [['5밀리미터', '5m'], ['미터', 'm'], ['5센티미터', '5m'], ['2그램', '2kg']]) assert.notEqual(answerKey(a), answerKey(b), `다른 단위: ${a} ≠ ${b}`);
assert.ok(isCorrect({ type: 'blank', q: '줄의 길이는 ___미터예요.', answers: ['5'] }, '5미터'), '빈칸 뒤 단위 이름까지 쓴 답');
assert.ok(isCorrect({ type: 'blank', q: '줄의 길이는 ___cm예요.', answers: ['5'] }, '5센티미터'), '빈칸 뒤 단위 기호를 이름으로 쓴 답');
assert.ok(!isCorrect({ type: 'blank', q: '줄의 길이는 ___미터예요.', answers: ['5'] }, '5밀리미터'), '다른 단위 이름');
assert.ok(accepts(['3.1ppm'], '3.1 피피엠') && accepts(['16도'], '섭씨 16도') && accepts(['16℃'], '섭씨 16℃') && accepts(['섭씨'], '섭씨'), '피피엠·섭씨');
{
  const en = (answers, value) => isCorrect({ type: 'short', q: '영어로 쓰세요.', answers }, value);
  for (const [answers, value] of [[['a paper pinwheel', 'pinwheel'], 'He saw a paper pinwheel.'], [['a paper pinwheel', 'pinwheel'], 'Seojun saw a pinwheel.'], [['dancing'], "Saki's friend is good at dancing."], [['moon stories'], 'Noa likes moon stories.'], [['five hundred yen', '500 yen'], 'The total is five hundred yen.'], [['500 yen'], "It's 500 yen."], [['Green Hall'], 'at Green Hall'], [['arrive'], 'to arrive'], [['park designer'], 'He would like to be a park designer.'], [['after lunch'], "I'll do it after lunch."], [['after lunch'], "They said they'd do it after lunch."]]) assert.ok(en(answers, value), `영어 문장 답: ${value}`);
  assert.ok(isCorrect({ type: 'short', q: '무엇인가요?', answers: ['명반', '백반'] }, '명반(백반)') && isCorrect({ type: 'short', q: '무엇인가요?', answers: ['명반', '백반'] }, '백반 (명반)'), '두 이름을 함께 쓴 답');
  assert.ok(!isCorrect({ type: 'short', q: '무엇인가요?', answers: ['명반', '백반'] }, '명반(소금)') && !isCorrect({ type: 'short', q: '무엇인가요?', answers: ['명반'] }, '명반(백반)'), '한 이름만 정답이면 틀림');
  for (const [answers, value] of [[['pinwheel'], 'a plastic pinwheel'], [['pinwheel'], 'Plastic pinwheel'], [['designer'], 'He wants to be a fashion designer.'], [['moon stories'], 'He liked animal books more than moon stories.'], [['dancing'], 'She is not good at dancing.'], [['dancing'], "She isn't good at dancing."], [['dancing'], 'singing and dancing'], [['after lunch'], "I can't do it after lunch."], [['Green Hall'], 'not Green Hall'], [['order'], 'border'], [['우산'], '그 우산']]) assert.ok(!en(answers, value), `틀린 영어 문장 답: ${value}`);
}
for (const said of ['달팽이', '달팽이예요.', '달팽이입니다']) assert.ok(accepts(['달팽이'], said), `문장으로 쓴 답: ${said}`);
for (const said of ['금강산이에요', '금강산 입니다']) assert.ok(accepts(['금강산'], said), `문장으로 쓴 답: ${said}`);
for (const said of ['달팽', '예요', '달팽이가 아니에요', '개구리예요']) assert.ok(!accepts(['달팽이'], said), `틀린 답: ${said}`);
assert.ok(accepts(['멈춰요', '예요'], '예요'));
for (const said of ['날씨요', '날씨이요']) assert.ok(accepts(['날씨'], said), `'요'만 붙인 답: ${said}`);
for (const [answer, said] of [['6개', '6개이다'], ['달팽이', '달팽이다'], ['1.5L', '1.5L이다'], ['사과', '사과이다.']]) assert.ok(accepts([answer], said), `'-(이)다'로 끝낸 답: ${said}`);
for (const said of ['달팽이가 아니다', '개구리다', '달팽다']) assert.ok(!accepts(['달팽이'], said), `틀린 답: ${said}`);
const blankOf = (q, ...answers) => ({ type: 'blank', q, answers });
for (const [q, said] of [[blankOf('4dL = ___mL', '400'), '400mL'], [blankOf('___를 써요.', '돋보기'), '돋보기를'], [blankOf('일본의 都道府県은 모두 ___개예요.', '47'), '47개예요']]) assert.ok(isCorrect(q, said), `빈칸 뒤의 말까지 쓴 답: ${said}`);
for (const [q, said] of [[blankOf('4dL = ___mL', '400'), 'mL'], [blankOf('4dL = ___mL', '400'), '40mL'], [blankOf('책___ 읽어요.', '을'), '를 읽어요']]) assert.ok(!isCorrect(q, said), `틀린 답: ${said}`);
assert.ok(isCorrect({ type: 'short', q: '무엇을 소개하는 글인가요?', answers: ['우산'] }, '우산을'), '조사를 붙인 답');
assert.ok(!isCorrect({ type: 'short', q: '무엇을 소개하는 글인가요?', answers: ['우산'] }, '우를'));
assert.deepEqual(spellings('책을 읽어^드렸어요.'), ['책을 읽어 드렸어요.', '책을 읽어드렸어요.'], '붙여 써도 되는 자리');
assert.deepEqual(spellings('여덟^시 삼십^분').length, 4);
assert.deepEqual(spellings('밥을 먹어요.'), ['밥을 먹어요.']);
assert.deepEqual(sentences('그래서 4cm 7mm는 4.7cm라고 써요. 0.1은 "영 점 일"이에요.'), ['그래서 4cm 7mm는 4.7cm라고 써요.', '0.1은 "영 점 일"이에요.']);
assert.deepEqual(sentences('"가자!" 하고 말했어요. "좋아. 가자."'), ['"가자!" 하고 말했어요.', '"좋아.', '가자."']);
const hints = (want, got) => align(dictationKey(want), dictationKey(got)).map(hint).filter(Boolean);
assert.deepEqual(hints('노란 우산을 들어요.', '노란 우산을 들어요'), []);
assert.deepEqual(hints('노란 우산을 들어요.', '노란 산을 들어요.'), ['□ 자리에 빠진 글자가 있어요.']);
assert.deepEqual(hints('밥을 먹어요.', '바을 먹어요.'), ["'바' 자에 받침이 빠졌어요."]);
assert.deepEqual(hints('밥을 먹어요.', '밥을먹어요.'), ['∨ 자리는 띄어 써요.']);
assert.deepEqual(hints('개가 와요.', '게가 와요.'), ["'게' 자의 모음을 다시 보세요."]);
assert.equal(soundKey('개'), soundKey('게'));
assert.deepEqual(untaught('누나는 가요.', 1), ['는', '가', '요'], '1주에 배우지 않은 글자');
assert.deepEqual([untaught('과자', 11), untaught('과자', 12)], [['과'], []], 'ㅘ는 12주부터');
assert.deepEqual([untaught('앉아 읽어요', 13), untaught('앉아 읽어요', 14)], [['앉', '읽'], []], '겹받침은 14주부터');
const STROKES = { ㄱ: 1, ㄴ: 1, ㄷ: 2, ㄹ: 3, ㅁ: 3, ㅂ: 4, ㅅ: 2, ㅇ: 1, ㅈ: 3, ㅊ: 4, ㅋ: 2, ㅌ: 3, ㅍ: 4, ㅎ: 3, ㄲ: 2, ㄸ: 4, ㅃ: 8, ㅆ: 4, ㅉ: 6,
  ㄳ: 3, ㄵ: 4, ㄶ: 4, ㄺ: 4, ㄻ: 6, ㄼ: 7, ㄽ: 5, ㄾ: 6, ㄿ: 7, ㅀ: 6, ㅄ: 6, ㅏ: 2, ㅑ: 3, ㅓ: 2, ㅕ: 3, ㅗ: 2, ㅛ: 3, ㅜ: 2, ㅠ: 3, ㅡ: 1, ㅣ: 1,
  ㅐ: 3, ㅔ: 3, ㅒ: 4, ㅖ: 4, ㅘ: 4, ㅝ: 4, ㅚ: 3, ㅟ: 3, ㅢ: 2, ㅙ: 5, ㅞ: 5 };
for (const [j, n] of Object.entries(STROKES)) {
  const paths = jamoParts(j);
  assert.equal(paths.length, n, `${j} 획수`);
}
for (const [word, wrong] of [['がっこう', ['がこう', 'がっこ', 'かっこう']], ['おばあさん', ['おばさん']], ['びょういん', ['びよういん']], ['せんせい', ['せんせ']], ['きて', ['きって']]]) {
  for (const w of wrong) assert.ok(misreadings(word).includes(w), `${word}의 틀린 읽기 ${w}`);
  assert.ok(!misreadings(word).includes(word));
}
const kanaStrokes = strokesOf(new Set(loadKana().flatMap((l) => l.letters)));
const kanjiStrokes = strokesOf(new Set(loadKanji().flatMap((g) => g.steps.flatMap((s) => s.kanji.map((k) => k.c)))));
const drawn = (paths) => paths.map(pointsOn);
const look = (c, strokes, ink) => judge(c, ink, strokes?.[c] ?? syllablePaths(c), lookalikes(c, strokes));
for (const [strokes, chars] of [[kanaStrokes, Object.keys(kanaStrokes)], [kanjiStrokes, Object.keys(kanjiStrokes)], [undefined, [...'가나다라마바사아자차카타파하강닭읽의왜귀뷁ㄱㅏㅎ']]]) {
  const failed = chars.filter((c) => { const r = look(c, strokes, drawn(strokes?.[c] ?? syllablePaths(c))); return !r.ok || r.stars !== 3; });
  assert.deepEqual(failed, [], '본보기대로 쓴 글자는 별 셋');
}
const small = syllablePaths('강').map((d) => pointsOn(d).map(([x, y]) => [30 + x / 2, 30 + y / 2]));
assert.match(look('강', undefined, small).notes.join(), /작아요/);
assert.match(look('나', undefined, drawn(syllablePaths('가'))).notes.join(), /'가'처럼 보여요/);
assert.match(look('人', kanjiStrokes, drawn(kanjiStrokes['入'])).notes.join(), /'入'처럼 보여요/);
for (const [want, got] of ['차자', '손송', '울굴', '말맡', '지시', '책잭', '꽃꽂', '중준']) assert.ok(!look(want, undefined, drawn(syllablePaths(got))).ok, `${want}를 ${got}로 쓰면 틀림`);
for (const [want, got] of ['末未', '土士', '人入', '七十'].filter((p) => [...p].every((c) => kanjiStrokes[c]))) assert.ok(!look(want, kanjiStrokes, drawn(kanjiStrokes[got])).ok, `${want}를 ${got}로 쓰면 틀림`);
const ja2 = drawn(syllablePaths('자'));
assert.ok(look('자', undefined, [[...ja2[0], ja2[1].at(-1)], ...ja2.slice(2)]).ok, 'ㅈ의 가로획과 삐침은 이어 써도 됨');
const ring = drawn(jamoParts('ㅇ'))[0].slice(0, -1);
for (const part of [0.25, 0.5, 0.75]) { const k = Math.round(ring.length * part); assert.ok(look('ㅇ', undefined, [[...ring.slice(k), ...ring.slice(0, k), ring[k]]]).ok, 'ㅇ은 어디서 시작해도 모양으로 봄'); }
assert.ok(look('や', kanaStrokes, drawn(kanaStrokes['や'])).ok && !look('ゃ', kanaStrokes, drawn(kanaStrokes['や'])).ok, '작은 ゃ를 크게 쓰면 틀림');
for (const { steps } of loadKanji()) {
  const pool = steps.flatMap((s) => s.kanji);
  for (const k of pool) for (let i = 0; i < 4; i++) for (const q of [readQuestion(k, pool), fillQuestion(k, pool)]) assert.ok(new Set(q.options).size === 4 && q.options.includes(q.answer), `${k.c} 보기: ${q.options}`);
  for (const k of pool.filter((p) => '三四六八'.includes(p.c))) for (let i = 0; i < 20; i++) assert.ok(!readQuestion(k, pool).options.some((o) => ['みつ', 'よつ', 'むつ', 'やつ'].includes(o)), '맞는 다른 읽기를 틀린 보기로 내지 않음');
}
const entry = new Map(loadKanji().flatMap(({ steps }) => steps.flatMap((s) => s.kanji)).map((k) => [k.c, k]));
const g1 = loadKanji().find(({ grade }) => grade === 1);
const missingReading = { ...g1, steps: g1.steps.map((s) => ({ ...s, kanji: s.kanji.map((k) => k.c === '一' ? { ...k, on: 'イツ' } : k) })) };
assert.ok(validateKanji([missingReading]).some((error) => error.includes('一 소학교 읽기가 빠짐: イチ')), '소학교 음훈이 빠지면 검사에서 찾음');
for (const [c, other, also] of [['上', '紙', 'かみ'], ['秋', '時', 'とき'], ['羽', '輪', 'わ'], ['種', '草', 'くさ'], ['城', '木', 'き']]) {
  const pool = [c, other, '一', '二'].map((x) => entry.get(x));
  for (let i = 0; i < 60; i++) { const q = readQuestion(entry.get(c), pool); assert.ok(!q.q.includes(`「${c}」`) || !q.options.includes(also), `${c}는 ${also}로도 읽으므로 틀린 보기로 내지 않음`); }
}
// 河原・川原「かわはら」는 JMnedict(https://shirabe.dev/text/names/), 迷子「まよいご」는 Kotobank(https://kotobank.jp/word/%E8%BF%B7%E5%AD%90-632937)를 근거로 검사합니다.
const SPECIAL_OTHER_READINGS = {
  明日: ['あした', 'みょうにち'], 河原: ['かわはら'], 川原: ['かわはら'], 昨日: ['さくじつ'], 今日: ['こんにち', 'こんち', 'こんじつ'], 果物: ['かぶつ'],
  今朝: ['こんちょう'], 景色: ['けいしょく'], 七夕: ['しちせき'], 今年: ['こんねん'], 一日: ['いちにち', 'いちじつ', 'ひとひ', 'いっぴ', 'つきたち'],
  大人: ['たいじん', 'だいにん', 'うし', 'おおびと'], 母さん: ['かかさん'], 清水: ['せいすい', 'きよみず'], 上手: ['じょうて', 'じょうしゅ', 'うわて', 'かみて'],
  兄さん: ['あにさん'], 姉さん: ['あねさん'], 博士: ['はくし'], 二十日: ['にじゅうにち'], 一人: ['いちにん'], 二人: ['ににん'],
  下手: ['しもて', 'したて', 'したで'], 迷子: ['まよいご'], 真面目: ['しんめんもく', 'しんめんぼく'], 眼鏡: ['がんきょう'], 茨城: ['いばらぎ'],
  宮城: ['きゅうじょう'], 鳥取: ['とりとり'], 大分: ['だいぶ', 'だいぶん'],
};
const special = JSON.parse(fs.readFileSync(path.join(ROOT, 'curriculum/kanji-readings.json'), 'utf8')).special;
const specialYomi = new Map(special.flatMap(({ word, reading, alternateSpellings = [] }) => [[word, reading], ...alternateSpellings.map((s) => [s, reading])]));
const marked = (word, yomi) => {
  const parts = word.match(/[\p{Script=Han}々]+|[^\p{Script=Han}々]+/gu);
  let offset = 0;
  return parts.map((part, i) => {
    if (!/[\p{Script=Han}々]/u.test(part)) { offset += part.length; return part; }
    const next = parts.slice(i + 1).find((p) => !/[\p{Script=Han}々]/u.test(p));
    const end = next ? yomi.indexOf(next, offset) : yomi.length;
    assert.ok(end >= offset, `${word} 읽기를 한자와 가나에 나눔`);
    const ruby = yomi.slice(offset, end);
    offset = end;
    return `${part}《${ruby}》`;
  }).join('');
};
for (const [word, others] of Object.entries(SPECIAL_OTHER_READINGS)) {
  const reading = specialYomi.get(word);
  assert.ok(reading, `${word} 기준 읽기가 있음`);
  const k = { c: word.match(/\p{Script=Han}/u)[0], on: '-', kun: '-', ko: '한자', words: [marked(word, reading)] };
  for (const other of others) {
    const decoy = { ...k, c: '偽', words: [`偽《${other}》`] };
    const q = readQuestion(k, [k, decoy]);
    assert.ok(!q.options.includes(other), `${word}는 ${other}로도 읽으므로 틀린 보기로 내지 않음`);
  }
}
assert.match(look('川', kanjiStrokes, drawn(kanjiStrokes['川']).map((s) => [...s].reverse())).notes.join(), /반대쪽/);
assert.match(look('二', kanjiStrokes, drawn(kanjiStrokes['二']).reverse()).notes.join(), /차례/);
assert.match(look('三', kanjiStrokes, drawn(kanjiStrokes['三']).slice(1)).notes.join(), /3획/);
const covered = (paths, size) => numbersAt(paths, size).some(([x, y], i, all) => all.slice(0, i).some(([a, b], k) => {
  const [[w, tall], [w2, tall2]] = [numberBox(i, size), numberBox(k, size)];
  return Math.abs(x - a) < (w + w2) / 2 && Math.abs(y - b) < (tall + tall2) / 2;
}));
const drawings = [...Object.keys(STROKES).map((j) => [j, jamoParts(j)]), ...Object.entries(loadStrokes(loadUnits()))];
assert.deepEqual(drawings.filter(([, paths]) => [7, 9, 10].some((size) => (size !== 10 || paths.length <= 8) && covered(paths, size))).map(([c]) => c), [], '획 번호가 서로 가려짐');

for (const said of ['돌아가다', '돌아가시다']) assert.ok(accepts(wordAnswers('돌아가다(높임)'), said), `괄호 표기 낱말 답: ${said}`);
const wordGradesData = loadWords();
assert.deepEqual(wordGradesData.map(({ grade, steps }) => [grade, steps.flatMap((s) => s.words).length]), [[1, 106], [2, 129], [3, 339], [4, 326], [5, 303], [6, 302]], '1~6학년 낱말 1,505개');
for (const { steps } of wordGradesData) {
  const pool = steps.flatMap((s) => s.words);
  for (const w of pool) {
    const q = wordQuestion(w, pool);
    assert.equal(new Set(q.options).size, 4, `${w.w} 낱말 보기 4개`);
    assert.ok(q.options.includes(w.w), `${w.w} 정답 포함`);
    assert.ok(!q.options.some((o) => w.sim.includes(o)), `${w.w} 비슷한말을 오답 보기로 내지 않음`);
    const samePosCount = pool.filter((x) => x.w !== w.w && x.pos === w.pos && !w.sim.includes(x.w) && x.meaning !== w.meaning).length;
    if (samePosCount >= 3) {
      assert.ok(q.options.every((o) => pool.find((x) => x.w === o)?.pos === w.pos), `${w.w} 같은 품사 보기`);
    }
  }
}
const spellingGradesData = loadSpelling();
// 예문은 낱말의 쓰임을 보여야 합니다. '-다'로 끝나는 말은 모양이 바뀌므로 앞부분만 견줍니다.
const CHANGED = { 돕다: '도왔', '돌아가다(높임)': '돌아가', 밉다: '미웠' };
for (const { grade, steps } of wordGradesData) for (const { w, ex } of steps.flatMap((s) => s.words)) {
  assert.ok(ex.includes(CHANGED[w] ?? (w.endsWith('다') ? w.slice(0, Math.max(1, w.length - 2)) : w)), `${grade}학년 '${w}'이 예문에 없음: ${ex}`);
}
assert.deepEqual(spellingGradesData.map(({ grade, steps }) => [grade, steps.length]), [[1, 6], [2, 10], [3, 13], [4, 14], [5, 14], [6, 14]], '1~6학년 맞춤법 71단계');
const extraBook = books(SUBJECTS, [{ id: 'g1-korean-33', subject: 'g1-korean', week: 33 }]).find((b) => b.file === 'g1-korean-3');
assert.equal(extraBook?.label, '국어 보탬 단원', '33주부터는 보탬 단원으로 표시');


const server = await preview({ configFile: false, root: `${ROOT}/web`, build: { outDir: '../dist' }, preview: { port: 4317, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 820, height: 1180 } });
const page = await context.newPage();
const problems = [];
async function prepare(tab) {
  // 이 환경에는 음성이 없어서 말하기 요청을 기록하는 가짜 음성을 씁니다.
  await tab.addInitScript(() => {
    const voices = ['ko-KR', 'ja-JP', 'en-US'].map((lang) => ({ lang }));
    window.said = [];
    window.held = [];
    const synth = {
      getVoices: () => (sessionStorage.mute ? voices.slice(1) : voices),
      speak: (u) => { window.said.push([u.lang, u.text]); if (sessionStorage.hold) window.held.push(u); else setTimeout(() => { u.onstart(); u.onend(); }, 5); },
      cancel: () => window.held.splice(0).forEach((u) => u.onerror({ error: 'interrupted' })),
    };
    Object.defineProperty(window, 'speechSynthesis', { value: synth });
  });
  tab.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  tab.on('pageerror', (e) => problems.push(e.message));
  tab.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
}
await prepare(page);
const base = 'http://localhost:4317/';
const open = async (tab, hash) => { await tab.goto(`${base}#${hash}`); await tab.waitForSelector(`#app[data-route="#${hash}"]`); };
const go = (hash) => open(page, hash);
const overflow = (tab = page) => tab.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

const units = loadUnits();
try {
  await Promise.all([375, 820, 1280].map(async (width) => {
    const wide = await browser.newContext({ viewport: { width, height: 900 } });
    const tab = await wide.newPage();
    await prepare(tab);
    const screens = [...units.map((u) => `/u/${u.id}/read`), ...['words', 'ask', 'write', 'dict', 'quiz', 'kanji'].map((name) => `/u/math-01/${name}`),
      '/', '/s/korean', '/hangul', '/hangul/h08', '/kana', '/kana/k11', '/kanji', '/kanji/g1-06', '/words', '/words/g1-01', '/words/g3-01', '/spelling', '/spelling/g1-01', '/spelling/g3-02', '/today', '/review', '/parent'];
    for (const hash of screens) {
      await open(tab, hash);
      assert.ok((await overflow(tab)) <= 0, `가로 넘침: ${hash} ${width}px`);
    }
    await wide.close();
  }));

  await page.setViewportSize({ width: 375, height: 800 });
  await go('/');
  await page.getByRole('button', { name: '큰 글씨' }).click();
  for (const hash of ['/', '/u/korean-12/read', '/u/korean-12/dict', '/u/korean-12/quiz', '/hangul/h08', '/parent']) {
    await go(hash);
    if (hash.endsWith('read')) {
      await page.getByRole('button', { name: '낱말 나누기' }).click();
      await page.locator('.word-pick').first().click();
    }
    assert.ok((await overflow()) <= 0, `큰 글씨 가로 넘침: ${hash}`);
  }
  await page.getByRole('button', { name: '큰 글씨' }).click();
  await go('/u/math-01/kanji');
  assert.ok(await page.locator('.tabs [aria-current]').evaluate((a) => { const r = a.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth; }), '고른 탭이 보임');

  await page.setViewportSize({ width: 820, height: 1180 });
  await go('/u/korean-01/write');
  await page.locator('textarea').first().fill('나는 아침에 우유를 마셔요.');
  await page.reload();
  await page.waitForSelector('textarea');
  assert.equal(await page.locator('textarea').first().inputValue(), '나는 아침에 우유를 마셔요.', '쓰기 저장');

  const unit = units.find((u) => u.id === 'korean-01');
  await go('/u/korean-01/quiz');
  const cards = page.locator('section .card');
  for (const [i, q] of unit.quiz.entries()) {
    const card = cards.nth(i);
    if (q.type === 'choice') await card.getByRole('button', { name: q.answer, exact: true }).click();
    else {
      await card.locator('input').fill(q.type === 'short' ? `${q.answers[0]}입니다.` : q.answers[0]);
      await card.getByRole('button', { name: '확인' }).click();
    }
    assert.match(await card.locator('.feedback').textContent(), /^정답!/, q.q);
  }
  assert.match(await page.locator('.score').textContent(), /5 \/ 5/);

  assert.ok((await page.locator('.tabs a.done').allTextContents()).includes('퀴즈'), '퀴즈를 마치면 바로 표시');
  assert.match(await page.locator('[data-stars]').textContent(), /★1/, '별이 바로 늘어남');
  await page.getByRole('button', { name: '처음부터 다시 풀기' }).click();
  assert.match(await page.locator('.score').textContent(), /최고 점수 5/);
  assert.equal(await page.locator('.choice:disabled').count(), 0, '다시 풀기');

  const wrongUnit = units.find((u) => u.id === 'korean-02');
  const typed = wrongUnit.quiz.findIndex((q) => q.type !== 'choice');
  await go('/u/korean-02/quiz');
  const field = page.locator('section .card').nth(typed).locator('input');
  await field.fill(' . ');
  await field.press('Enter');
  assert.ok(await field.isEnabled(), '빈 답은 채점하지 않음');
  await field.fill('틀린 답');
  await field.press('Enter');
  await go('/review');
  assert.equal(await page.locator('#app .card').count(), 1, '오답 노트');
  assert.match(await page.locator('.sub').textContent(), /1개/);
  await page.locator('.card input').fill('또 틀림');
  await page.locator('.card input').press('Enter');
  await page.getByRole('button', { name: '다시 풀기' }).click();
  await page.locator('.card input').fill(wrongUnit.quiz[typed].answers[0]);
  await page.locator('.card input').press('Enter');
  assert.match(await page.locator('.sub').textContent(), /없어요/, '맞히면 오답에서 빠짐');
  await go('/');
  assert.match(await page.locator('.sub').textContent(), /공부한 날 1일 .* 다시 풀 문제 0개/);

  await go('/u/korean-01/dict');
  const dictation = page.locator('section .card').first();
  const write = async (value) => { await dictation.locator('input').fill(value); await dictation.locator('input').press('Enter'); };
  await write('');
  assert.equal(await dictation.locator('.letters').count(), 0, '빈칸이면 정답을 보여 주지 않음');
  const first = [...unit.dict[0]];
  await write(first.slice(1).join(''));
  assert.equal(await dictation.locator('.letters').first().locator('.miss').count(), 1, '한 글자를 빠뜨리면 한 곳만 표시');
  await write(unit.dict[0]);
  assert.match(await dictation.textContent(), /정확해요/);
  await write(first.slice(1).join(''));
  assert.match(await dictation.textContent(), /맞혔어요/, '한 번 맞힌 기록은 남음');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage['kids-bilingual-workbook']).units['korean-01'].dict[0]), true);

  await go('/u/korean-12/read');
  await page.getByLabel('읽기 빠르기').selectOption('0.65');
  await page.reload();
  await page.waitForSelector('#app h1');
  assert.equal(await page.getByLabel('읽기 빠르기').inputValue(), '0.65', '읽기 빠르기 저장');
  await page.evaluate(() => { sessionStorage.hold = '1'; });
  await page.getByRole('button', { name: '모두 듣기' }).click();
  assert.equal(await page.locator('.sentence.on').count(), 1, '읽는 문장 표시');
  await page.locator('.sentence').nth(2).click();
  assert.equal(await page.locator('.sentence.on').count(), 0, '다른 문장을 누르면 이전 표시가 사라짐');
  assert.equal(await page.evaluate(() => window.held.length), 1, '겹쳐 읽지 않음');
  await page.evaluate(() => { speechSynthesis.cancel(); delete sessionStorage.hold; });
  await page.getByRole('button', { name: '낱말 나누기' }).click();
  await page.locator('.word-pick').first().click();
  const word = (await page.locator('.word-pick').first().textContent()).replace(/[^가-힣]/g, '');
  assert.equal((await page.locator('.syllable b').allTextContents()).join(''), word, '낱말을 글자로 나눔');
  assert.ok((await page.locator('.syllable i').count()) >= word.length * 2, '첫소리와 모음 표시');

  const decimal = units.flatMap((u) => u.text.map((t) => [u.id, t])).find(([, t]) => /\d\.\d/.test(t));
  await go(`/u/${decimal[0]}/read`);
  const shown = await page.locator('.sentence').allTextContents();
  assert.ok(!shown.some((t) => /\d\.$/.test(t) && !decimal[1].includes(`${t} `) && !decimal[1].endsWith(t)), `소수점에서 끊김: ${shown.join(' / ')}`);

  const point = units.flatMap((u) => u.quiz.map((q, i) => ({ u, q, i }))).find(({ q }) => /\d\.\d/.test(q.answers?.[0]));
  await go(`/u/${point.u.id}/quiz`);
  const pointCard = page.locator('section .card').nth(point.i);
  await pointCard.locator('input').fill(point.q.answers[0].replace('.', ''));
  await pointCard.locator('input').press('Enter');
  assert.match(await pointCard.locator('.feedback').textContent(), /^아쉬워요/, '소수점을 빼면 오답');

  await go('/u/math-14/quiz');
  await page.evaluate(() => { window.said.length = 0; });
  const spoken = units.find((u) => u.id === 'math-14').quiz.findIndex((q) => /\d\/\d/.test(q.q));
  await page.getByRole('button', { name: '문제 듣기' }).nth(spoken).click();
  await page.waitForFunction(() => window.said.length > 0);
  assert.match(await page.evaluate(() => window.said[0][1]), /분의/, '분수를 우리말로 읽음');
  const heard = async (hash, part) => {
    await go(hash);
    await page.evaluate(() => { window.said.length = 0; });
    await page.locator('.sentence', { hasText: part }).first().click();
    await page.waitForFunction(() => window.said.length > 0);
    return (await page.evaluate(() => window.said.map(([, text]) => text).join(' '))).replace(/\s+/g, ' ');
  };
  assert.match(await heard('/u/math-29/read', '□+8=23'), /네모 더하기 8 는 23/, '□를 네모로 읽음');
  assert.match(await heard('/u/math-29/read', '20-□=14'), /20 빼기 네모/, '□ 앞의 빼기를 읽음');
  assert.match(await heard('/u/math-20/read', '17÷5=3…2'), /3 나머지 2/, '나머지를 읽음');
  assert.doesNotMatch(await heard('/u/math-30/read', '■■■'), /■|네모/, '그래프의 그림은 읽지 않음');
  await go('/u/math-14/quiz');
  await page.evaluate(() => { sessionStorage.mute = '1'; });
  await page.getByRole('button', { name: '문제 듣기' }).first().click();
  assert.match(await page.locator('#notice').textContent(), /한국어 음성/, '음성이 없으면 알림');
  await page.evaluate(() => { delete sessionStorage.mute; });

  const same = loadHangul().find((l) => l.words.some(([a]) => l.words.some(([b]) => a !== b && soundKey(a) === soundKey(b))));
  if (same) {
    await go(`/hangul/${same.id}`);
    for (let i = 0; i < 20; i++) {
      await page.reload();
      await page.waitForSelector('.choice');
      const options = await page.locator('.choice').allTextContents();
      assert.equal(new Set(options.map(soundKey)).size, options.length, `소리가 같은 보기: ${options}`);
    }
  }

  const tablet = await browser.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, colorScheme: 'dark' });
  const touch = await tablet.newPage();
  touch.on('pageerror', (e) => problems.push(e.message));
  await open(touch, '/hangul/h02');
  await touch.waitForSelector('.pad');
  await touch.evaluate(() => document.fonts.ready);
  const canvas = touch.locator('.pad').first();
  await canvas.scrollIntoViewIfNeeded();
  const ink = () => canvas.evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 60) n++; return n; });
  const box = await canvas.boundingBox();
  const cdp = await tablet.newCDPSession(touch);
  const finger = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x: box.x + x, y: box.y + y, id })) });
  assert.equal(await ink(), 0);
  await finger('touchStart', [[20, 20, 1]]);
  await finger('touchEnd', []);
  const dot = await ink();
  assert.ok(dot > 20, '점을 찍을 수 있음');
  await finger('touchStart', [[20, 50, 1]]);
  await finger('touchMove', [[60, 50, 1]]);
  const line = await ink();
  await finger('touchStart', [[60, 50, 1], [300, 80, 2]]);
  await finger('touchMove', [[60, 50, 1], [340, 80, 2]]);
  await finger('touchEnd', []);
  assert.ok(line > dot && (await ink()) < line * 1.2, '두 번째 손가락은 선을 긋지 않음');
  await touch.getByRole('button', { name: '한 획 지우기' }).first().click();
  assert.equal(await ink(), dot, '한 획 지우기');
  await touch.getByRole('button', { name: '모두 지우기' }).first().click();
  assert.equal(await ink(), 0, '모두 지우기');

  await open(touch, '/u/math-01/read');
  await touch.waitForSelector('.goal');
  const contrast = await touch.locator('.goal').evaluate((el) => {
    const lum = (c) => c.match(/\d+/g).slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
    const [a, b] = [lum(getComputedStyle(el).color), lum(getComputedStyle(el).backgroundColor)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  });
  assert.ok(contrast >= 4.5, `어두운 화면 학습 목표 대비 ${contrast.toFixed(1)}`);

  await go('/u/korean-01/write');
  const second = await context.newPage();
  await open(second, '/u/science-01/read');
  await second.getByRole('button', { name: '소리 내어 읽었어요' }).click();
  await page.waitForFunction(() => document.querySelector('textarea'));
  await page.locator('textarea').first().fill('다른 탭의 기록도 지키기');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage['kids-bilingual-workbook']).units['science-01'].reads), 1, '두 탭의 기록이 서로 지워지지 않음');
  await second.close();

  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await page.locator('textarea').first().fill('저장 공간이 없을 때');
  assert.match(await page.locator('#notice').textContent(), /저장하지 못했어요/, '저장 실패 알림');
  await page.reload();

  const grades = [...new Set(SUBJECTS.filter((s) => units.some((u) => u.subject === s.id)).map((s) => s.grade))];
  const draw = async (paths, back = false) => {
    const pad = page.locator('.practice .pad');
    await pad.scrollIntoViewIfNeeded();
    const box = await pad.boundingBox();
    const at = ([x, y]) => [box.x + (x / 109) * box.width, box.y + (y / 109) * box.height];
    for (const d of paths) {
      const line = back ? pointsOn(d).reverse() : pointsOn(d);
      await page.mouse.move(...at(line[0]));
      await page.mouse.down();
      for (const p of line) await page.mouse.move(...at(p));
      await page.mouse.up();
    }
    await page.getByRole('button', { name: '확인', exact: true }).click();
    return page.locator('.practice .feedback').textContent();
  };
  const memo = () => page.evaluate(() => JSON.parse(localStorage['kids-bilingual-workbook']).memo);
  await go('/kanji/g1-01');
  await page.evaluate(() => { window.said.length = 0; });
  await page.locator('.jp .say').first().click();
  await page.waitForFunction(() => window.said.length > 0);
  assert.ok(await page.evaluate(() => window.said.every(([lang, text]) => lang === 'ja-JP' && !text.includes(' '))), '띄어 쓴 일본어를 이어서 읽음');
  assert.match(await draw(kanjiStrokes['一']), /★★★/, '따라 쓰기');
  await page.getByRole('button', { name: '다음: 보고 쓰기' }).click();
  assert.match(await draw(kanjiStrokes['一'], true), /반대쪽/, '거꾸로 그은 획');
  await page.getByRole('button', { name: '3 가리고 쓰기' }).click();
  assert.equal(await page.locator('.practice .strokes').count(), 0, '가리고 쓸 때는 본보기를 보여 주지 않음');
  const answers = await page.locator('#app').evaluate((app) => [...app.querySelectorAll('*')].filter((el) => el.children.length === 0 && el.textContent.includes('一') && getComputedStyle(el).visibility === 'visible' && getComputedStyle(el).color !== 'rgba(0, 0, 0, 0)').map((el) => el.outerHTML));
  assert.deepEqual(answers, [], '가리고 쓸 때 화면에 답이 보이지 않음');
  await draw(kanjiStrokes['一']);
  assert.equal((await memo())['w:一'][0], 1, '가리고 쓴 결과를 기억함');
  await page.getByRole('button', { name: '읽기 문제 10개 풀기' }).click();
  for (let i = 0; i < 10; i++) {
    const options = await page.locator('.drill .choice').allTextContents();
    assert.equal(new Set(options).size, 4, `보기 4개가 서로 다름: ${options}`);
    await page.locator('.drill .choice').first().click();
    assert.equal(await page.locator('.drill .choice.right').count(), 1, '정답 표시');
    await page.locator('.drill > .btn').click();
  }
  assert.match(await page.locator('.drill .score').textContent(), /10개 중/);
  assert.equal(Object.keys(await memo()).filter((k) => k.startsWith('r:')).length, 10, '읽기 열 글자를 기록함');
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage['kids-bilingual-workbook']);
    localStorage['kids-bilingual-workbook'] = JSON.stringify({ ...saved, memo: { 'r:一': [0, 0], 'w:あ': [2, 0], 'w:강': [0, 0], 'r:二': [1, 99999] } });
  });
  await page.reload();
  await go('/today');
  assert.match(await page.locator('.sub').textContent(), /읽기 1개, 쓰기 2개/, '볼 날이 된 글자만 나옴');
  await page.locator('.drill .choice').first().click();
  await page.locator('.drill > .btn').click();
  await page.getByRole('button', { name: '이어서 쓰기' }).click();
  assert.match(await draw(kanaStrokes['あ']), /잘 썼어요/, '가나 가리고 쓰기');
  assert.equal((await memo())['w:あ'][0], 3, '맞힐수록 뒤로 미룸');
  await page.getByRole('button', { name: '다음 글자' }).click();
  assert.match(await draw(syllablePaths('가')), /처럼 보여요|획으로|달라요/, '한글 틀리게 쓰기');
  await page.getByRole('button', { name: '다음 글자' }).click();
  assert.match(await page.locator('.score').textContent(), /마쳤어요/);
  assert.equal((await memo())['w:강'][0], 0, '틀린 글자는 오늘 다시');

  const firstWordStep = wordGradesData[0].steps[0];
  await go(`/words/${firstWordStep.id}`);
  await page.getByRole('button', { name: '뜻 보고 고르기' }).click();
  for (let i = 0; i < firstWordStep.words.length; i++) {
    const options = await page.locator('.drill .choice').allTextContents();
    assert.equal(new Set(options).size, 4, `낱말 보기 4개가 서로 다름: ${options}`);
    await page.locator('.drill .choice').first().click();
    assert.equal(await page.locator('.drill .choice.right').count(), 1, '낱말 정답 표시');
    await page.locator('.drill > .btn').click();
  }
  assert.equal(Object.keys(await memo()).filter((k) => k.startsWith('v:')).length, firstWordStep.words.length, '낱말 결과를 기록함');
  assert.ok(await page.locator('.word-head').first().isVisible(), '문제를 마치면 낱말 카드가 다시 보임');
  await page.getByRole('button', { name: '듣고 쓰기' }).click();
  assert.ok(!await page.locator('.word-head').first().isVisible(), '듣고 쓰는 동안 낱말 카드를 가림');
  await page.locator('.drill input').fill(firstWordStep.words[0].w);
  await page.locator('.drill input').press('Enter');
  assert.match(await page.locator('.drill .feedback').textContent(), /정답!|아쉬워요/, '낱말 듣고 쓰기 채점');

  const spStep = spellingGradesData[2].steps[1];
  await go(`/spelling/${spStep.id}`);
  const spCards = page.locator('.spelling-items .card');
  assert.equal(await spCards.count(), 6, '맞춤법 6문항');
  for (let i = 0; i < spStep.items.length; i++) {
    await spCards.nth(i).getByRole('button', { name: spStep.items[i].answer, exact: true }).click();
    assert.match(await spCards.nth(i).locator('.feedback').textContent(), /^정답!/);
  }
  assert.equal((await memo())[`s:${spStep.id}`][0], 1, '맞춤법 단계 결과를 기록함');
  const spDict = page.locator('.spelling-dict .card').first();
  await spDict.locator('input').fill(spStep.dict[0]);
  await spDict.locator('input').press('Enter');
  assert.match(await spDict.textContent(), /정확해요/, '맞춤법 받아쓰기');

  const dueWord = firstWordStep.words[0].w;
  await page.evaluate(([w, sid]) => {
    const saved = JSON.parse(localStorage['kids-bilingual-workbook']);
    localStorage['kids-bilingual-workbook'] = JSON.stringify({ ...saved, memo: { [`v:${w}`]: [0, 0], [`s:${sid}`]: [0, 0] } });
  }, [dueWord, spStep.id]);
  await page.reload();
  await go('/today');
  assert.match(await page.locator('.sub').textContent(), /낱말 1개.*맞춤법 1개/, '오늘의 연습에 낱말·맞춤법이 나옴');
  await page.locator('.drill .choice').first().click();
  await page.locator('.drill > .btn').click();
  await page.getByRole('button', { name: '이어서 맞춤법' }).click();
  for (let i = 0; i < spStep.items.length; i++) {
    await page.locator('.drill .choice').first().click();
    await page.locator('.drill > .btn').click();
  }
  assert.match(await page.locator('.score').textContent(), /마쳤어요/, '낱말·맞춤법 복습 완료');

  const asked = units.find((u) => u.quiz.some((q) => q.type !== 'choice'));
  const spot = asked.quiz.findIndex((q) => q.type !== 'choice');
  await go(`/u/${asked.id}/quiz`);
  const card = page.locator('#app section .card').nth(spot);
  await card.locator('input').fill('다른 말');
  await card.getByRole('button', { name: '확인', exact: true }).click();
  assert.ok((await page.evaluate(() => Object.keys(JSON.parse(localStorage['kids-bilingual-workbook']).wrong))).includes(`${asked.id}:${spot}`));
  await card.getByRole('button', { name: '보호자: 이 답도 맞아요' }).click();
  assert.ok(!(await page.evaluate(() => Object.keys(JSON.parse(localStorage['kids-bilingual-workbook']).wrong))).includes(`${asked.id}:${spot}`), '보호자가 맞다고 바꾸면 오답에서 빠짐');

  await go('/u/korean-01/dict');
  await page.getByText('손으로 쓰고 글씨 확인하기').first().click();
  await page.getByRole('button', { name: '글씨 확인' }).first().click();
  const byHand = page.locator('details[open]').first();
  assert.match(await byHand.textContent(), /먼저 칸에 써 보세요/, '빈칸을 칭찬하지 않음');
  const sentence = units.find((u) => u.id === 'korean-01').dict[0];
  const writeLine = async (text) => {
    await byHand.getByRole('button', { name: '모두 지우기' }).click();
    const canvas = byHand.locator('.pad');
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    const across = await canvas.evaluate((el) => el.width / 120);
    const cell = box.width / across;
    for (const [i, c] of [...text].entries()) {
      for (const d of syllablePaths(c) ?? []) {
        const line = pointsOn(d).map(([x, y]) => [box.x + ((i % across) + x / 109) * cell, box.y + (Math.floor(i / across) + y / 109) * cell]);
        await page.mouse.move(...line[0]);
        await page.mouse.down();
        for (const p of line) await page.mouse.move(...p);
        await page.mouse.up();
      }
    }
    await byHand.getByRole('button', { name: '글씨 확인' }).click();
    return byHand.textContent();
  };
  const cells = [...sentence].filter((c) => /[가-힣 ]/.test(c)).length;
  assert.ok((await writeLine(sentence)).includes(`${cells}칸 중 ${cells}칸을 바르게`), '문장을 바르게 씀');
  const noSpace = await writeLine(sentence.replace(' ', ''));
  assert.ok(noSpace.includes(`${cells}칸 중 ${cells - 1}칸을 바르게`) && noSpace.includes('앞에서 한 칸을 띄어 써요'), `띄어쓰기만 틀림: ${noSpace}`);
  const eitherWay = units.find((u) => u.id === 'g2-korean-01');
  if (eitherWay) {
    const [[at, marked]] = Object.entries(eitherWay.loose);
    await go('/u/g2-korean-01/dict');
    const card = page.locator('section .card').nth(Number(at));
    await card.getByText('손으로 쓰고 글씨 확인하기').click();
    const all = [...marked].filter((c) => /[가-힣 ^]/.test(c)).length;
    for (const text of spellings(marked)) {
      await card.locator('input').fill(text);
      await card.locator('input').press('Enter');
      assert.match(await card.textContent(), /정확해요/, `붙여 써도 되는 자리: ${text}`);
      assert.ok((await writeLine(text)).includes(`${all}칸 중 ${all}칸을 바르게`), `손으로 써도 붙여 써도 됨: ${text}`);
    }
    await go('/kana/k03');
    await page.locator('.kanji-picks button', { hasText: 'を' }).click();
    await page.getByRole('button', { name: '3 가리고 쓰기' }).click();
    assert.match(await page.locator('.cue').textContent(), /ほん□よむ/, 'お와 소리가 같은 を를 가릴 도움말');
    await go('/hangul/h05');
    await page.locator('.kanji-picks button', { hasText: 'ㅖ' }).click();
    await page.getByRole('button', { name: '3 가리고 쓰기' }).click();
    assert.match(await page.locator('.cue').textContent(), /모음「시□」/, 'ㅒ와 소리가 같은 ㅖ를 가릴 도움말');
  }
  if (units.some((u) => u.subject === 'g1-korean')) {
    await go('/check/g1-korean');
    for (let i = 0; i < 10; i++) {
      if (await page.locator('.choice').count()) await page.locator('.choice').first().click();
      else { await page.locator('.answers input').fill('모름'); await page.getByRole('button', { name: '확인', exact: true }).click(); }
      await page.getByRole('button', { name: i < 9 ? '다음' : '결과 보기', exact: true }).click();
    }
    assert.match(await page.locator('#app').textContent(), /지난 확인: 10문제 중/, '복습 시작 주 안내');
    await page.getByRole('link', { name: '다시 확인하기' }).click();
    await page.getByText('1 / 10').waitFor();
  }

  await go('/');
  assert.equal(await page.locator('.subject').first().getAttribute('href'), '#/s/korean', '처음에는 지금까지 쓰던 3학년');
  for (const grade of grades.length > 1 ? grades : []) {
    await page.getByRole('button', { name: new RegExp(`^${grade}학년`) }).click();
    await page.waitForSelector(`.grades button:has-text("${grade}학년")[aria-pressed=true]`);
    const expected = SUBJECTS.filter((s) => s.grade === grade && units.some((u) => u.subject === s.id)).map((s) => `#/s/${s.id}`);
    assert.deepEqual(await page.locator('.subject').evaluateAll((list) => list.map((a) => a.getAttribute('href'))), expected, `${grade}학년 과목`);
  }
  if (grades.includes(1)) {
    await page.getByRole('button', { name: /^1학년/ }).click();
    await page.waitForSelector('.subject[href="#/s/g1-korean"]');
    await page.reload();
    await page.waitForSelector('.subject');
    assert.equal(await page.locator('.subject').first().getAttribute('href'), '#/s/g1-korean', '고른 학년을 기억함');
    await go('/u/g1-korean-01/quiz');
    const first = units.find((u) => u.id === 'g1-korean-01');
    assert.equal(await page.locator('.choice').count(), first.quiz.filter((q) => q.type === 'choice').length * 3, '1학년은 보기 3개');
  }

  await go('/parent');
  const links = await page.locator('a[href^="pdf/"]').evaluateAll((list) => list.map((a) => a.getAttribute('href')));
  const printed = books(SUBJECTS, units);
  assert.equal(new Set(printed.map((b) => b.file)).size, printed.length, 'PDF 이름이 서로 다름');
  for (const { file } of printed) for (const kind of ['workbook', 'answers']) assert.ok(links.includes(`pdf/${file}-${kind}.pdf`), `${file} ${kind} PDF 링크`);
  for (const { grade } of wordGradesData) for (const kind of ['workbook', 'answers']) assert.ok(links.includes(`pdf/words-g${grade}-${kind}.pdf`), `words-g${grade} ${kind} PDF 링크`);
  for (const { grade } of spellingGradesData) for (const kind of ['workbook', 'answers']) assert.ok(links.includes(`pdf/spelling-g${grade}-${kind}.pdf`), `spelling-g${grade} ${kind} PDF 링크`);
  assert.ok(printed.some((b) => b.file === 'week-32') && printed.some((b) => b.file === 'korean-2'), '3학년 PDF 이름은 그대로');
  const pdf = path.join(ROOT, 'dist/pdf');
  if (fs.existsSync(pdf)) assert.deepEqual(fs.readdirSync(pdf).filter((f) => f.endsWith('.pdf') && !links.includes(`pdf/${f}`)), [], '만든 PDF는 모두 보호자 화면에 있음');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '내보내기' }).click()]);
  const saved = await download.path();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: '기록 지우기' }).click();
  await page.waitForFunction(() => Object.keys(JSON.parse(localStorage['kids-bilingual-workbook']).units).length === 0);
  await page.waitForSelector('input[type=file]');
  // 기록을 가져오면 페이지가 스스로 새로 열립니다.
  await Promise.all([page.waitForEvent('load'), page.locator('input[type=file]').setInputFiles({ name: 'study-record.json', mimeType: 'application/json', buffer: fs.readFileSync(saved) })]);
  await page.waitForFunction(() => JSON.parse(localStorage['kids-bilingual-workbook']).units['korean-01']?.best === 5);

  await go('/u/korean-02/kanji');
  await page.waitForSelector('.strokes .ink');
  assert.ok((await page.locator('.strokes .ink').count()) > 0, '한자 획순');

  const fresh = await browser.newContext({ serviceWorkers: 'block' });
  const visit = await fresh.newPage();
  const network = await fresh.newCDPSession(visit);
  await network.send('Network.enable');
  const received = new Map();
  network.on('Network.responseReceived', (e) => received.set(e.requestId, [e.response.url, 0]));
  network.on('Network.loadingFinished', (e) => { if (received.has(e.requestId)) received.get(e.requestId)[1] = e.encodedDataLength; });
  await open(visit, '/');
  await visit.waitForLoadState('networkidle');
  const names = [...received.values()].map(([url]) => url);
  const total = [...received.values()].reduce((n, [, size]) => n + size, 0) / 1024;
  if (process.env.SIZES) console.log(`첫 화면 ${Math.round(total)}KB`, [...received.values()].map(([url, size]) => `${url.split('/').pop()} ${Math.round(size / 1024)}`));
  // 5·6학년의 과목·한자·낱말·맞춤법 목록과 글꼴 글자가 늘어 한도를 220KB에서 240KB로 올렸습니다. 단원·획순·전체 글꼴은 여전히 받지 않습니다.
  assert.ok(total < 240, `첫 화면이 ${Math.round(total)}KB를 받음 (한도 240KB)`);
   assert.ok(!names.some((n) => /units-|strokes-|gowun-all|titles-[^3]|words-g|spelling-g|figures-|quiz-items-/.test(n)), `첫 화면에 필요 없는 파일: ${names}`);
  await open(visit, '/u/korean-01/write');
  await visit.waitForLoadState('networkidle');
  assert.ok(![...received.values()].some(([url]) => url.includes('gowun-all')), '교재 글자는 추린 글꼴에 모두 있음');
  await Promise.all([visit.waitForResponse((r) => r.url().includes('gowun-all')), visit.locator('textarea').first().fill('뷁')]);
  await fresh.close();

  const traveller = await browser.newContext();
  const offline = await traveller.newPage();
  offline.on('pageerror', (e) => problems.push(e.message));
  await open(offline, '/');
  await offline.evaluate(() => navigator.serviceWorker.ready);
  await offline.waitForFunction(() => navigator.serviceWorker.controller);
  await traveller.setOffline(true);
  await offline.reload();
  await offline.waitForSelector('.hero');
  // 보탬 단원 때문에 과목마다 마지막 주가 다릅니다.
  const last = (s) => Math.max(...units.filter((u) => u.subject === s).map((u) => u.week));
  for (const s of ['korean', 'english', 'math', 'science', 'social', 'history']) await open(offline, `/u/${s}-${last(s)}/kanji`);
  assert.ok((await offline.locator('.strokes .ink').count()) > 0, '인터넷 없이 획순 보기');
  assert.ok(await offline.evaluate(() => document.fonts.load("20px 'Klee One'", '漢字').then((f) => f.every((x) => x.status === 'loaded'))), '인터넷 없이 글꼴 보기');
  await traveller.close();

  if (process.env.SHOTS) {
    for (const [name, hash] of [['home', '/'], ['read', '/u/korean-12/read'], ['kanji', '/u/math-13/kanji'], ['hangul', '/hangul/h02']]) {
      await go(hash);
      await page.waitForTimeout(3500);
      await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
    }
  }
  assert.deepEqual(problems, []);
  console.log(`웹 검사 통과: 단원 ${units.length}개 × 3개 화면 폭, 저장·퀴즈·오답·받아쓰기·읽어 주기·터치 필기·획순·첫 화면 용량·오프라인`);
} finally {
  await browser.close();
  await server.close();
}
