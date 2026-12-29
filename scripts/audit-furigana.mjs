// 내가 적은 후리가나와 형태소 분석기(kuromoji)의 읽기를 비교해 사람이 볼 목록을 만듭니다.
import path from 'node:path';
import kuromoji from 'kuromoji';
import { ROOT, RUBY, loadUnits } from './lib.mjs';

const tokenizer = await new Promise((ok, fail) => kuromoji
  .builder({ dicPath: path.join(ROOT, 'node_modules/kuromoji/dict') })
  .build((e, t) => (e ? fail(e) : ok(t))));
const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const seen = new Set();
let total = 0;
for (const u of loadUnits()) {
  for (const s of [u.titleJa, ...u.ja, ...u.terms.map((t) => t.ja)]) {
    if (seen.has(s) || !s.includes('《')) continue;
    seen.add(s);
    total++;
    const mine = hira(s.replace(RUBY, '$2'));
    const auto = hira(tokenizer.tokenize(s.replace(RUBY, '$1')).map((t) => t.reading ?? t.surface_form).join(''));
    if (mine !== auto) console.log(`${u.id}\t${s}\n\t나: ${mine}\n\t분석기: ${auto}`);
  }
}
console.log(`검사 ${total}건`);
