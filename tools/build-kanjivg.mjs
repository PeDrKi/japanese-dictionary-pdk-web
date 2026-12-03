// Tạo data/kanjivg/ từ bản KanjiVG gốc: chỉ giữ đường nét + số thứ tự nét của kanji (U+3400–9FFF) và kana (U+3040–30FF).
// Bỏ các biến thể (-Kaisho…), chữ Latin, và toàn bộ siêu dữ liệu → ~7,5 MB thay vì ~55 MB.
// Dùng:  git clone --depth 1 https://github.com/KanjiVG/kanjivg  &&  node tools/build-kanjivg.mjs kanjivg/kanji
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const src = process.argv[2];
if (!src || !fs.existsSync(src)) { console.error('Cách dùng: node tools/build-kanjivg.mjs <thư mục kanjivg/kanji>'); process.exit(1); }
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data/kanjivg');
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) if (f.endsWith('.svg')) fs.unlinkSync(path.join(out, f));   // dựng lại từ đầu, không để sót file cũ

const HEADER = '<!-- KanjiVG (c) Ulrich Apel — CC BY-SA 3.0 — https://kanjivg.tagaini.net -->';
let n = 0, bytes = 0; const bad = [], byCount = new Map();   // số nét → các kanji (cho data/kanji_strokes.txt)
for (const f of fs.readdirSync(src).sort()) {
  const m = /^([0-9a-f]{5})\.svg$/.exec(f); if (!m) continue;                   // bỏ biến thể có dấu '-'
  const cp = parseInt(m[1], 16);
  if (!((cp >= 0x3400 && cp <= 0x9fff) || (cp >= 0x3040 && cp <= 0x30ff))) continue;
  const s = fs.readFileSync(path.join(src, f), 'utf8');
  const paths = [...s.matchAll(/<path\b[^>]*?\sd="([^"]+)"/g)].map(x => x[1]);
  const nums = [...s.matchAll(/<text transform="matrix\(1 0 0 1 ([\d.\-]+) ([\d.\-]+)\)">(\d+)<\/text>/g)].map(x => ({ x: x[1], y: x[2], v: x[3] }));
  if (!paths.length || paths.length !== nums.length) { bad.push(f + ` (${paths.length} nét / ${nums.length} số)`); continue; }
  const body = paths.map(d => `<path d="${d}"/>`).join('\n') + '\n' + nums.map(t => `<text x="${t.x}" y="${t.y}">${t.v}</text>`).join('\n');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 109 109">${HEADER}\n${body}\n</svg>\n`;
  fs.writeFileSync(path.join(out, f), svg); n++; bytes += Buffer.byteLength(svg);
  if (cp >= 0x3400) byCount.set(paths.length, (byCount.get(paths.length) || '') + String.fromCodePoint(cp));
}
console.log(`Đã ghi ${n} file, ${(bytes / 1048576).toFixed(2)} MB → ${out}`);
// Bảng số nét: mỗi dòng "<số nét>\t<các kanji có số nét đó>" — nhỏ (~20 KB), app nạp một lần để tra số nét tức thì
const idx = [...byCount].sort((a, b) => a[0] - b[0]).map(([k, s]) => k + '\t' + s).join('\n') + '\n';
fs.writeFileSync(path.join(out, '../kanji_strokes.txt'), idx);
console.log(`Bảng số nét: ${[...byCount.values()].join('').length} kanji, ${(Buffer.byteLength(idx) / 1024).toFixed(1)} KB → data/kanji_strokes.txt`);
if (bad.length) console.log('Bỏ qua (không khớp nét/số):', bad.join(', '));
