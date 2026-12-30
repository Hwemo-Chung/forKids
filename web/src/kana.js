// 한국어를 쓰는 아이가 자주 놓치는 긴 소리, 작은 っ, 탁음, 작은 ゃゅょ로 틀린 읽기를 만듭니다.
const CLEAR = 'かきくけこさしすせそたちつてとはひふへほ';
const VOICED = 'がぎぐげござじずぜぞだぢづでどばびぶべぼ';
const LONG_U = /([うくすつぬふむゆるぐずぶぷゅおこそとのほもよろごぞどぼぽょ])う/;
const LONG_I = /([えけせてねへめれげぜでべぺ])い/;
const SAME = /([あかさたなはまやらわがざだばぱゃ])あ|([いきしちにひみりぎじびぴ])い|([えけせてねへめれげぜでべぺ])え/;

export function misreadings(kana) {
  const out = new Set();
  out.add(kana.replace(LONG_U, '$1')).add(kana.replace(LONG_I, '$1')).add(kana.replace(SAME, (m) => m[0]));
  out.add(kana.replace('っ', ''));
  if (!kana.includes('っ')) out.add(kana.replace(/([^んっ])([かきくけこさしすせそたちつてと])/, '$1っ$2'));
  out.add(kana.replace(/[ゃゅょ]/, (c) => 'やゆよ'['ゃゅょ'.indexOf(c)]));
  [...kana].forEach((c, i) => {
    const other = VOICED[CLEAR.indexOf(c)] ?? CLEAR[VOICED.indexOf(c)];
    if (other) out.add(kana.slice(0, i) + other + kana.slice(i + 1));
  });
  if (!LONG_U.test(kana)) out.add(kana.replace(/([こそとのほもよろごぞどぼょゅ])(?!う)/, '$1う'));
  out.delete(kana);
  return [...out].filter((r) => !/^[っんゃゅょ]/.test(r));
}
