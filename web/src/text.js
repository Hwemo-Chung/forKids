const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];

export function syllable(c) {
  const n = c.codePointAt(0) - 0xac00;
  if (n < 0 || n > 11171) return null;
  return { cho: CHO[Math.floor(n / 588)], jung: JUNG[Math.floor((n % 588) / 28)], jong: JONG[n % 28] };
}

const join = (cho, jung, jong) => String.fromCodePoint(0xac00 + (CHO.indexOf(cho) * 21 + JUNG.indexOf(jung)) * 28 + JONG.indexOf(jong));
// 자모 하나만 다른 음절들
export const neighbors = (c) => {
  const s = syllable(c);
  return s ? [...[...CHO].map((x) => join(x, s.jung, s.jong)), ...[...JUNG].map((x) => join(s.cho, x, s.jong)), ...JONG.map((x) => join(s.cho, s.jung, x))].filter((x) => x !== c) : [];
};

const SAME_SOUND = { ㅔ: 'ㅐ', ㅖ: 'ㅒ', ㅚ: 'ㅙ', ㅞ: 'ㅙ' };
export const soundKey = (word) => [...word].map((c) => {
  const s = syllable(c);
  return s ? s.cho + (SAME_SOUND[s.jung] ?? s.jung) + s.jong : c;
}).join('.');

const unify = (s) => s.normalize('NFC')
  .replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
const dropMarks = (s) => s.replace(/[,!?"()[\]…·・･、。『』「」〈〉《》]|\.(?!\d)/g, '');
// 소수 끝의 0은 값을 바꾸지 않으므로 지웁니다(2.50 = 2.5, 24.0% = 24%).
const trimZeros = (s) => s.replace(/(\d)\.(\d*[1-9])?0+(?!\d)/g, (_, a, b) => a + (b ? `.${b}` : ''));

// 수 뒤의 단위 이름은 기호로 맞춥니다(18제곱미터 = 18m², 12리터 = 12L). 긴 이름이 먼저 와야 합니다.
const UNIT_WORDS = { 세제곱센티미터: 'cm3', 제곱센티미터: 'cm2', 세제곱미터: 'm3', 제곱킬로미터: 'km2', 제곱미터: 'm2', 센티미터: 'cm', 밀리미터: 'mm', 킬로미터: 'km', 밀리리터: 'ml', 킬로그램: 'kg', 미터: 'm', 리터: 'l', 그램: 'g', 퍼센트: '%', 피피엠: 'ppm' };
const UNIT_RE = new RegExp(`(^|\\d)(${Object.keys(UNIT_WORDS).join('|')})`, 'g');
// 수 앞의 '섭씨'는 뒤의 ℃·도와 뜻이 겹쳐 뺍니다(섭씨 16도 = 16도).
const unitWords = (s, lead = false) => s.replace(/섭씨(?=-?\d)/g, '').replace(UNIT_RE, (m, d, w) => (d || lead ? d + UNIT_WORDS[w] : m));
// NFKC는 ㎤·cm³·cm3처럼 같은 단위를 한 가지로 맞춥니다.
export const answerKey = (s) => unitWords(trimZeros(dropMarks(unify(s).normalize('NFKC'))).toLowerCase().replace(/[\s']/g, ''));
const ENDINGS = ['이에요', '예요', '입니다', '이요', '이다', '요', '다'];
export const accepts = (answers, value) => {
  const given = answerKey(value);
  const said = [given, ...ENDINGS.filter((e) => given.endsWith(e)).map((e) => given.slice(0, -e.length))];
  return answers.map(answerKey).some((a) => said.includes(a));
};
const samePoint = (a, b) => a[0] === b[0] && a[1] === b[1];
const collinear = (a, b, c) => (b[0] - a[0]) * (c[1] - b[1]) === (b[1] - a[1]) * (c[0] - b[0])
  && b[0] >= Math.min(a[0], c[0]) && b[0] <= Math.max(a[0], c[0])
  && b[1] >= Math.min(a[1], c[1]) && b[1] <= Math.max(a[1], c[1]);
function simpleRing(points) {
  if (!Array.isArray(points) || points.length < 3 || points.some((p) => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isInteger))) return [];
  const ring = points.map((p) => [...p]);
  if (ring.length > 3 && samePoint(ring[0], ring.at(-1))) ring.pop();
  if (new Set(ring.map(([x, y]) => `${x},${y}`)).size !== ring.length) return [];
  let changed = true;
  while (changed && ring.length > 3) {
    changed = false;
    for (let i = 0; i < ring.length; i++) {
      if (collinear(ring[(i + ring.length - 1) % ring.length], ring[i], ring[(i + 1) % ring.length])) {
        ring.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return ring;
}
export function samePolygon(expected, actual) {
  const a = simpleRing(expected);
  const b = simpleRing(actual);
  if (a.length < 3 || b.length !== a.length) return false;
  return [1, -1].some((direction) => b.some((_, start) => a.every((p, i) => samePoint(p, b[(start + direction * i + b.length * 2) % b.length]))));
}
// 낱말의 괄호는 뜻을 가리는 표시라 읽거나 답할 때 뺍니다.
export const bare = (s) => s.replace(/\([^)]*\)/g, '');
export const wordAnswers = (w) => [...new Set([bare(w), w, ...(w === '돌아가다(높임)' ? ['돌아가시다'] : [])])];
// 영어 답은 문장으로 써도 맞습니다(He saw a paper pinwheel.). 정답 앞에는 주어·동사 같은 틀말만 와야 해서
// not·than·and나 다른 꾸밈말(a plastic pinwheel)이 붙으면 틀립니다. 맨 앞의 대문자 낱말은 이름(Noa likes …)으로 봅니다.
const FRAME = new Set(('a an the it it\'s its this that that\'s is are was were am be i i\'m i\'ll i\'d you he he\'s he\'d she she\'s she\'d we we\'d they they\'re they\'d said says '
  + 'my your his her our their can will would could do does did to at in on of for about saw see sees like likes liked love loves loved '
  + 'enjoy enjoys enjoyed want wants wanted read reads go goes went friend total answer name place job good really usually also').split(' '));
const inSentence = (answers, value) => {
  const words = unify(value).trim().split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}¥$]+|[^\p{L}\p{N}%']+$/gu, '')).filter(Boolean);
  return words.some((_, k) => k > 0 && k <= 6 && accepts(answers, words.slice(k).join(' '))
    && words.slice(0, k).every((w, i) => FRAME.has(w.toLowerCase()) || (i === 0 && k > 1 && /^\p{Lu}/u.test(w))));
};
// '무엇을 샀나요?'에 '우산을'이라고 쓰거나 '4dL = ___mL'에 '400mL'라고 빈칸 뒤의 말까지 쓴 답도 맞습니다.
const JOSA = ['을', '를', '이', '가', '은', '는'];
export const isCorrect = (q, value) => {
  if (q.type === 'choice') return value === q.answer;
  if (q.type === 'order') return Array.isArray(value) && value.length === q.answer.length && q.answer.every((item, i) => item === value[i]);
  if (q.type === 'draw') return samePolygon(q.answer, value);
  if (accepts(q.answers, value) || inSentence(q.answers, value)) return true;
  // 같은 것을 두 이름으로 함께 쓴 답(명반(백반), 포자(홀씨))은 두 이름이 모두 정답일 때 맞습니다.
  const both = typeof value === 'string' && value.match(/^([^()]+)\(([^()]+)\)$/);
  if (both && accepts(q.answers, both[1]) && accepts(q.answers, both[2])) return true;
  const given = answerKey(value);
  const after = unitWords(answerKey(q.q.split('___')[1] ?? ''), true);
  const extra = q.type === 'blank' ? [...after].map((_, i) => after.slice(0, i + 1)) : JOSA;
  return extra.some((e) => given.endsWith(e) && accepts(q.answers, given.slice(0, -e.length)));
};
export const dictationKey = (s) => dropMarks(unify(s)).replace(/\s+/g, ' ').trim();
// 원고의 ^는 띄어 쓰는 것이 원칙이고 붙여 써도 되는 자리입니다 (한글 맞춤법 제43항, 제47항). 띄어 쓴 문장이 맨 앞에 옵니다.
export const spellings = (sentence) => {
  const [first, ...rest] = sentence.split('^');
  return rest.reduce((all, part) => all.flatMap((s) => [`${s} ${part}`, s + part]), [first]);
};

export const sentences = (line) => line.match(/\S.*?(?:[.?!]+["'”’)\]]*(?=\s+(?!하고\s)|$)|$)/g) ?? [];

export function align(wantText, gotText) {
  const want = [...wantText];
  const got = [...gotText];
  const change = (a, b) => {
    if (a === b) return 0;
    if (a === ' ' || b === ' ') return 3;
    const [x, y] = [syllable(a), syllable(b)];
    return x && y && (x.cho === y.cho || x.jung === y.jung) ? 1 : 1.5;
  };
  const cost = Array.from({ length: want.length + 1 }, (_, i) => Array.from({ length: got.length + 1 }, (_, j) => i + j));
  for (let i = 1; i <= want.length; i++) {
    for (let j = 1; j <= got.length; j++) {
      cost[i][j] = Math.min(cost[i - 1][j - 1] + change(want[i - 1], got[j - 1]), cost[i - 1][j] + 1, cost[i][j - 1] + 1);
    }
  }
  const out = [];
  let i = want.length;
  let j = got.length;
  while (i || j) {
    if (i && j && cost[i][j] === cost[i - 1][j - 1] + change(want[i - 1], got[j - 1])) out.unshift({ want: want[--i], got: got[--j] });
    else if (i && cost[i][j] === cost[i - 1][j] + 1) out.unshift({ want: want[--i], got: '' });
    else out.unshift({ want: '', got: got[--j] });
  }
  return out;
}

export function hint({ want, got }) {
  if (want === got) return null;
  if (want === ' ') return '∨ 자리는 띄어 써요.';
  if (got === ' ') return '⌒ 자리는 붙여 써요.';
  if (!got) return '□ 자리에 빠진 글자가 있어요.';
  if (!want) return `줄을 그은 '${got}' 자는 없어도 돼요.`;
  if (want.toLowerCase() === got.toLowerCase()) return `'${got}' 자의 대문자와 소문자를 확인해요.`;
  const [w, g] = [syllable(want), syllable(got)];
  const wrong = w && g ? [w.cho !== g.cho && '첫소리를', w.jung !== g.jung && '모음을', w.jong !== g.jong && '받침을'].filter(Boolean) : [];
  if (wrong.length !== 1) return `'${got}' 자리를 다시 들어 보세요.`;
  if (wrong[0] === '받침을' && !g.jong) return `'${got}' 자에 받침이 빠졌어요.`;
  if (wrong[0] === '받침을' && !w.jong) return `'${got}' 자에는 받침이 없어요.`;
  return `'${got}' 자의 ${wrong[0]} 다시 보세요.`;
}
