import fs from 'node:fs';
import path from 'node:path';
import * as hb from 'harfbuzzjs';
import subsetFont from 'subset-font';
import { convert } from 'fontverter';
import { ROOT, SUBJECTS } from './lib.mjs';

const source = (name) => fs.readFileSync(path.join(ROOT, 'node_modules/@fontsource', name));
const isJapanese = (c) => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々、。「」・]/u.test(c);

async function charactersIn(font) {
  const sfnt = await convert(font, 'sfnt');
  const face = new hb.Face(new hb.Blob(sfnt.buffer.slice(sfnt.byteOffset, sfnt.byteOffset + sfnt.length)));
  return new Set([...face.collectUnicodes()].map((c) => String.fromCodePoint(c)));
}

function unicodeRange(chars) {
  const codes = chars.map((c) => c.codePointAt(0)).sort((a, b) => a - b);
  const ranges = [];
  for (const c of codes) {
    if (ranges.at(-1)?.[1] === c - 1) ranges.at(-1)[1] = c;
    else ranges.push([c, c]);
  }
  return ranges.map(([a, b]) => `U+${a.toString(16)}${a === b ? '' : `-${b.toString(16)}`}`).join(',');
}

export async function buildFonts(text, out) {
  const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));
  const kana = Array.from({ length: 0x30ff - 0x3041 }, (_, i) => String.fromCharCode(0x3041 + i));
  const used = [...new Set([...text, ...ascii, ...kana])];
  const first = new Set([...kana, ...SUBJECTS.map((s) => s.ja).join('')]);
  const gowun = source('gowun-dodum/files/gowun-dodum-korean-400-normal.woff2');
  const klee = source('klee-one/files/klee-one-japanese-400-normal.woff2');
  const faces = [
    ['Gowun Dodum', 'gowun-text', gowun, (c) => !isJapanese(c) && !ascii.includes(c)],
    ['Gowun Dodum', 'gowun-latin', source('gowun-dodum/files/gowun-dodum-latin-400-normal.woff2'), () => true],
    ['Klee One', 'klee-kana', klee, (c) => first.has(c)],
    ['Klee One', 'klee-kanji', klee, (c) => isJapanese(c) && !first.has(c)],
    ['Klee One', 'klee-latin', source('klee-one/files/klee-one-latin-400-normal.woff2'), (c) => ascii.includes(c)],
  ];
  // 같은 이름의 글꼴은 나중에 적은 것이 먼저 쓰입니다. 아이가 교재에 없는 글자를 입력할 때만 전체 글꼴을 받습니다.
  fs.writeFileSync(path.join(out, 'gowun-all.woff2'), gowun);
  const css = [`@font-face{font-family:'Gowun Dodum';font-display:swap;src:url(./gowun-all.woff2) format('woff2');unicode-range:U+3131-318e,U+ac00-d7a3}`];
  let bytes = 0;
  for (const [family, file, font, wanted] of faces) {
    const available = await charactersIn(font);
    const chars = used.filter((c) => available.has(c) && wanted(c));
    const subset = await subsetFont(font, chars.join(''), { targetFormat: 'woff2' });
    bytes += subset.length;
    fs.writeFileSync(path.join(out, `${file}.woff2`), subset);
    css.push(`@font-face{font-family:'${family}';font-display:swap;src:url(./${file}.woff2) format('woff2');unicode-range:${unicodeRange(chars)}}`);
  }
  const symbols = used.filter((c) => /[\p{S}\p{P}]/u.test(c) && !isJapanese(c));
  const missing = new Set(symbols);
  for (const [, , font] of faces.slice(0, 2)) for (const c of await charactersIn(font)) missing.delete(c);
  const shards = JSON.parse(source('gowun-dodum/unicode.json'));
  for (const [name, range] of Object.entries(shards)) {
    const spans = range.split(',').map((r) => r.replace('U+', '').split('-').map((v) => parseInt(v, 16)));
    const chars = [...missing].filter((c) => spans.some(([a, b = a]) => c.codePointAt(0) >= a && c.codePointAt(0) <= b));
    if (!chars.length) continue;
    const subset = await subsetFont(source(`gowun-dodum/files/gowun-dodum-${name.replace(/[[\]]/g, '')}-400-normal.woff2`), chars.join(''), { targetFormat: 'woff2' });
    css.push(`@font-face{font-family:'Gowun Dodum';src:url(data:font/woff2;base64,${subset.toString('base64')}) format('woff2');unicode-range:${unicodeRange(chars)}}`);
  }
  fs.writeFileSync(path.join(out, 'fonts.css'), `${css.join('\n')}\n`);
  console.log(`글꼴 ${faces.length}개 ${Math.round(bytes / 1024)}KB`);
}
