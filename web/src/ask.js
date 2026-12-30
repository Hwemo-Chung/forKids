import { reading, shuffled } from './ui.js';
import { misreadings } from './kana.js';

export const plain = (s) => s.replace(/《[^》]*》/g, '');
const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
// 한 글자짜리 낱말은 다른 읽기도 맞을 수 있습니다. 三つ는 みっつ로 세지만 みつ로도 읽습니다.
const OTHER = { 三つ: 'みつ', 四つ: 'よつ', 六つ: 'むつ', 八つ: 'やつ' };
function alsoRight(k, word) {
  const tail = plain(word).split(k.c)[1];
  if (plain(word)[0] !== k.c || /[^ぁ-ゖ]/.test(tail ?? '')) return [];
  return [OTHER[plain(word)], ...[k.on, k.kun].flatMap((list) => hira(list).split('・')).map((r) => r.split('(')[0] + tail)].filter(Boolean);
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
