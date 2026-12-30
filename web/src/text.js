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
const dropMarks = (s) => s.replace(/[,!?"()[\]…]|\.(?!\d)/g, '');

export const answerKey = (s) => dropMarks(unify(s)).toLowerCase().replace(/[\s']/g, '');
export const accepts = (answers, value) => {
  const given = answerKey(value);
  const word = given.replace(/(?:이에요|예요|입니다)$/, '');
  return answers.map(answerKey).some((a) => a === given || a === word);
};
export const dictationKey = (s) => dropMarks(unify(s)).replace(/\s+/g, ' ').trim();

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
