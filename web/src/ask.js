import { reading, shuffled } from './ui.js';
import { misreadings } from './kana.js';

export const plain = (s) => s.replace(/《[^》]*》/g, '');
const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
// JMdict의 다른 읽기를 오답에서 빼고, 河原・川原「かわはら」는 JMnedict(https://shirabe.dev/text/names/), 迷子「まよいご」는 Kotobank(https://kotobank.jp/word/%E8%BF%B7%E5%AD%90-632937)를 근거로 합니다.
const OTHER = { 三つ: 'みつ', 四つ: 'よつ', 六つ: 'むつ', 八つ: 'やつ', 山: 'むれ', 川: 'がわ', 人: 'と', 家: 'ち', 弟: 'おとと・おと', 時: 'どき', 安心: 'あんじん', 顔: 'がお',
  回る: 'みる', 道: 'ち', 秋: 'とき', 羽: 'わ', 係: 'がかり', 反る: 'かえる', 平ら: 'だいら', 服: 'ぶく', 歯: 'よわい', 種: 'くさ', 好き: 'ずき', 城: 'き', 観客: 'かんかく', 付ける: 'づける', 位: 'ぐらい', 郡: 'こおり', 生産: 'せいざん',
  明日: 'あした・みょうにち', 河原: 'かわはら', 川原: 'かわはら', 昨日: 'さくじつ', 今日: 'こんにち・こんち・こんじつ', 果物: 'かぶつ', 今朝: 'こんちょう', 景色: 'けいしょく', 七夕: 'しちせき', 今年: 'こんねん',
  一日: 'いちにち・いちじつ・ひとひ・いっぴ・つきたち', 大人: 'たいじん・だいにん・うし・おおびと', 母さん: 'かかさん', 清水: 'せいすい・きよみず', 上手: 'じょうて・じょうしゅ・うわて・かみて', 兄さん: 'あにさん', 姉さん: 'あねさん', 博士: 'はくし',
  二十日: 'にじゅうにち', 一人: 'いちにん', 二人: 'ににん', 下手: 'しもて・したて・したで', 迷子: 'まよいご', 真面目: 'しんめんもく・しんめんぼく', 眼鏡: 'がんきょう', 茨城: 'いばらぎ', 宮城: 'きゅうじょう', 鳥取: 'とりとり', 大分: 'だいぶ・だいぶん' };
function alsoRight(k, word) {
  const listed = OTHER[plain(word)]?.split('・') ?? [];
  const tail = plain(word).split(k.c)[1];
  if (plain(word)[0] !== k.c || /[^ぁ-ゖ]/.test(tail ?? '')) return listed;
  return [...listed, ...[k.on, k.kun].flatMap((list) => hira(list).split('・')).map((r) => r.split('(')[0] + tail)];
}

export function readQuestion(k, pool) {
  const word = shuffled(k.words)[0];
  const answer = reading(word);
  const every = pool.flatMap((p) => p.words);
  const right = [...every.filter((w) => plain(w) === plain(word)).map(reading), ...alsoRight(k, word)];
  const near = shuffled(misreadings(answer).filter((r) => !right.includes(r))).slice(0, 2);
  const rest = shuffled([...new Set(every.map(reading))].filter((r) => !right.includes(r) && !near.includes(r)));
  return { type: 'choice', mute: true, q: `어떻게 읽나요? 「${plain(word)}」`, options: shuffled([answer, ...near, ...rest].slice(0, 4)), answer, say: answer, why: `${plain(word)} = ${answer} (${k.ko})` };
}
export function fillQuestion(k, pool) {
  const word = shuffled(k.words)[0];
  const others = shuffled(pool.filter((p) => p.c !== k.c && p.ko !== k.ko)).slice(0, 3).map((p) => p.c);
  return { type: 'choice', mute: true, q: `□에 들어갈 한자는? 「${plain(word).replaceAll(k.c, '□')}」 ${reading(word)}, ${k.ko}`, options: shuffled([k.c, ...others]), answer: k.c, say: reading(word), why: `${plain(word)} = ${reading(word)}` };
}

export function wordQuestion(w, pool) {
  const blocked = new Set([w.w, ...(w.sim ?? [])]);
  const valid = (x) => !blocked.has(x.w) && !(x.sim ?? []).includes(w.w) && x.meaning !== w.meaning;
  const same = shuffled(pool.filter((x) => valid(x) && x.pos === w.pos));
  const rest = shuffled(pool.filter((x) => valid(x) && x.pos !== w.pos));
  const picked = [];
  for (const x of [...same, ...rest]) {
    if (picked.length === 3) break;
    if (!picked.includes(x.w)) picked.push(x.w);
  }
  return { type: 'choice', q: `뜻이 '${w.meaning}'인 낱말은?`, options: shuffled([w.w, ...picked]), answer: w.w, why: `${w.w}: ${w.meaning} (${w.ex})` };
}
