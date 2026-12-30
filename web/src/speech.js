import { state } from './store.js';
import { notify } from './ui.js';

const synth = window.speechSynthesis;
const NAMES = { ko: '한국어', ja: '일본어', en: '영어' };
const UNITS = { km: '킬로미터', cm: '센티미터', mm: '밀리미터', m: '미터', kg: '킬로그램', g: '그램', mL: '밀리리터', L: '리터' };
const JA = '\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Han}々ー';
const RUN = new RegExp(`[A-Za-z][A-Za-z0-9 ,.'’?!-]*|[${JA}][${JA}、。・ ]*|[^A-Za-z${JA}]+`, 'gu');
const IS_JA = new RegExp(`^[${JA}]`, 'u');

const SHAPES = { '□': '네모', '■': '검은 네모', '○': '흰 동그라미', '●': '검은 동그라미', '◎': '겹동그라미', '♣': '클로버' };

const readable = (text) => text
  .replace(/[□■○●◎♣←→―]{2,}/g, ' ')
  .replace(/(\d)…(?=\d)/g, '$1 나머지 ')
  .replace(/(\d+)\s*\/\s*(\d+)/g, '$2분의 $1')
  .replace(/(\d)\s?(km|cm|mm|kg|mL|m|g|L)(?![A-Za-z])/g, (_, n, unit) => n + UNITS[unit])
  .replace(/([\d_)□])\s*[-−]\s*(?=[\d_(□])/g, '$1 빼기 ')
  .replace(/\+/g, ' 더하기 ').replace(/×/g, ' 곱하기 ').replace(/÷/g, ' 나누기 ')
  .replace(/=/g, ' 는 ').replace(/>/g, ' 크다 ').replace(/</g, ' 작다 ')
  .replace(/_{2,}/g, ' 무엇 ').replace(/[□■○●◎♣]/g, (c) => SHAPES[c]);

export function segments(text, lang) {
  const runs = lang ? [[text, lang]] : (readable(text).match(RUN) ?? [])
    .map((s) => [s, /^[A-Za-z]/.test(s) ? 'en-US' : IS_JA.test(s) ? 'ja-JP' : 'ko-KR']);
  // Chrome의 온라인 음성은 한 번에 15초쯤 읽으면 끊기므로 일본어 글은 문장마다 나눕니다.
  // 낮은 학년의 일본어는 읽기 쉽게 띄어 썼지만, 그대로 읽히면 말이 끊깁니다.
  return runs.flatMap(([s, l]) => (l === 'ja-JP' ? s.replace(/ +/g, '').match(/[^。]+。?/g) ?? [] : [s]).map((part) => [part, l]))
    .filter(([s]) => /[\p{L}\p{N}]/u.test(s));
}

let turn = 0;
let finish = null;
let watch = 0;
// Chrome은 참조가 없는 발화를 도중에 수거해 end 이벤트를 보내지 않습니다.
let current = null;

const silent = (lang) => notify(`소리가 안 나와요. 이 기기에 ${NAMES[lang.slice(0, 2)]} 음성이 있는지 보호자와 확인해 주세요.`);

function say(text, lang, rate) {
  return new Promise((done) => {
    const u = new SpeechSynthesisUtterance(text);
    current = u;
    u.lang = lang;
    u.rate = rate;
    const end = () => {
      if (current === u) clearTimeout(watch);
      done();
    };
    u.onstart = () => { if (current === u) clearTimeout(watch); };
    u.onend = end;
    u.onerror = (e) => {
      if (current === u && e.error !== 'interrupted' && e.error !== 'canceled') silent(lang);
      end();
    };
    const voices = synth.getVoices();
    if (voices.length && !voices.some((v) => v.lang.startsWith(lang.slice(0, 2)))) silent(lang);
    clearTimeout(watch);
    watch = setTimeout(() => silent(lang), 4000);
    synth.speak(u);
  });
}

export function stop() {
  turn++;
  clearTimeout(watch);
  current = null;
  finish?.();
  finish = null;
  synth?.cancel();
}

export async function speakList(items, onStep = () => {}, { lang, rate = state.settings.rate } = {}) {
  stop();
  if (!synth) {
    silent(lang ?? 'ko-KR');
    return;
  }
  const mine = turn;
  finish = () => onStep(-1);
  for (const [i, item] of items.entries()) {
    onStep(i);
    for (const [text, l] of segments(item, lang)) {
      await say(text, l, rate);
      if (mine !== turn) return;
    }
  }
  finish = null;
  onStep(-1);
}
export const speak = (text, lang, rate) => speakList([text], undefined, { lang, rate });
window.addEventListener('pagehide', stop);
