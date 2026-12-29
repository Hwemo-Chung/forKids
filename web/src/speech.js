const synth = window.speechSynthesis;
let token = 0;
export let rate = 0.85;
export const setRate = (r) => { rate = r; };
export const supported = Boolean(synth);

function segments(text, lang) {
  if (lang) return [[text, lang]];
  return (text.match(/[A-Za-z][A-Za-z0-9 ,.'?!-]*|[^A-Za-z]+/g) ?? [])
    .map((s) => [s, /^[A-Za-z]/.test(s) ? 'en-US' : 'ko-KR'])
    .filter(([s]) => /[\p{L}\p{N}]/u.test(s));
}

function say(text, lang) {
  return new Promise((done) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = rate;
    u.voice = synth.getVoices().find((v) => v.lang.replace('_', '-').startsWith(lang.slice(0, 2))) ?? null;
    u.onend = u.onerror = done;
    synth.speak(u);
  });
}

export async function speak(text, lang, mine = ++token) {
  if (!synth) return;
  synth.cancel();
  for (const [s, l] of segments(text, lang)) {
    if (mine !== token) return;
    await say(s, l);
  }
}

export async function speakList(items, onStep) {
  if (!synth) return;
  const mine = ++token;
  for (let i = 0; i < items.length && mine === token; i++) {
    onStep(i);
    await speak(items[i], undefined, mine);
  }
  if (mine === token) onStep(-1);
}
export const stop = () => { token++; synth?.cancel(); };
