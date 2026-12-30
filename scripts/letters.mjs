import { syllable } from '../web/src/text.js';

// 1학년 1학기에 글자를 배우는 차례입니다. [첫소리, 모음, 받침]이고 앞 주에 배운 글자는 계속 씁니다.
const ORDER = [
  ['ㅇㄴ', 'ㅏㅓㅗㅜㅡㅣ', ''], ['ㄱㄷ', '', ''], ['ㅁㄹ', '', ''], ['ㅂㅅ', '', ''],
  ['ㅈ', 'ㅑㅕㅛㅠ', ''], ['ㅊㅎ', '', ''], ['ㅋㅌㅍ', '', ''], ['', 'ㅐㅔ', ''],
  ['ㄲㄸㅃㅆㅉ', '', ''], ['', '', 'ㄴㅁㅇ'], ['', '', 'ㄹㄱㅂ'], ['', 'ㅘㅝㅚㅟㅢ', ''],
  ['', '', 'ㄷㅅㅈㅊㅋㅌㅍㅎㄲㅆ'], ['', 'ㅒㅖㅙㅞ', 'ㄳㄵㄶㄺㄻㄼㄾㄿㅀㅄ'],
];

export const newLetters = (week) => [...new Set((ORDER[week - 1] ?? []).join(''))];

export function untaught(text, week) {
  const [cho, jung, jong] = [0, 1, 2].map((i) => new Set(ORDER.slice(0, week).map((o) => o[i]).join('')));
  return [...new Set([...text].filter((c) => {
    const s = syllable(c);
    return s && !(cho.has(s.cho) && jung.has(s.jung) && (!s.jong || jong.has(s.jong)));
  }))];
}
