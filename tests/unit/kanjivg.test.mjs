import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadApp, ROOT } from '../helpers/load.mjs';

const app = loadApp(['core', 'data', 'conflict', 'fx', 'ui', 'compound', 'kanjivg']);
const S = app.get('S'), KVG = app.get('KVG');
const DIR = path.join(ROOT, 'data/kanjivg');
const mk = (character, o = {}) => ({ id: character + (o.id || ''), type: 'kanji', character, deleted_at: null, ...o });

test('kvgCode: mã 5 chữ số hex đúng tên file KanjiVG', () => {
  assert.equal(app.run("kvgCode('日')"), '065e5');
  assert.equal(app.run("kvgCode('あ')"), '03042');
  assert.equal(app.run("kvgCode('一')"), '04e00');
});
test('kvgCodes: chỉ lấy kanji/kana, bỏ chữ Latin, bỏ trùng, giữ thứ tự', () => {
  assert.deepEqual(Array.from(app.run("kvgCodes({ character: '日本日abc語' })")), ['065e5', '0672c', '08a9e']);
  assert.deepEqual(Array.from(app.run("kvgCodes({ character: 'ABC 123' })")), []);
  assert.deepEqual(Array.from(app.run("kvgCodes({ character: '𠮟' })")), []);   // ngoài phạm vi (CJK Ext-B) → không đòi tải
  assert.deepEqual(Array.from(app.run("kvgCodes({})")), []);
});
test('kvgParse: đọc đủ nét và số thứ tự nét từ file thật (日 có 4 nét)', () => {
  const strokes = app.run('kvgParse')(fs.readFileSync(path.join(DIR, '065e5.svg'), 'utf8'));
  assert.equal(strokes.length, 4);
  assert.deepEqual(Array.from(strokes, s => s.text.value), ['1', '2', '3', '4']);
  assert.ok(strokes.every(s => /^M[-\d.,]+/.test(s.path) && Number.isFinite(+s.text.x) && Number.isFinite(+s.text.y) && Array.isArray(s.groups)));
});
test('dữ liệu data/kanjivg: mọi file đọc được, số nét = số thứ tự nét, có đủ kanji thông dụng', () => {
  const files = fs.readdirSync(DIR).filter(f => f.endsWith('.svg')), parse = app.run('kvgParse');
  assert.ok(files.length > 6000, 'chỉ có ' + files.length + ' file');
  for (const f of files) {
    assert.match(f, /^[0-9a-f]{5}\.svg$/);
    const txt = fs.readFileSync(path.join(DIR, f), 'utf8'), n = parse(txt).length, t = (txt.match(/<text /g) || []).length;
    assert.ok(n > 0 && n === t, `${f}: ${n} nét / ${t} số`);
  }
  for (const ch of '日本語学校食水あアん') assert.ok(files.includes(app.run('kvgCode')(ch) + '.svg'), ch + ' thiếu');
});
test('kvgPlan: lọc thẻ đã tải / chưa tải / không có dữ liệu; chỉ đếm thẻ kanji chưa xóa', () => {
  S.cards = [mk('日'), mk('本'), mk('語', { deleted_at: '2026-01-01T00:00:00Z' }), mk('水'), mk('鿿'), { ...mk('食'), type: 'vocab' }, mk('日', { id: '2' })];
  KVG.have = new Set(['065e5']); KVG.missing = new Set(['09fff']);
  const p = app.run('kvgPlan()');
  assert.equal(p.total, 5);                                   // 日, 本, 水, 鿿, 日(trùng chữ) — không tính thẻ đã xóa và thẻ từ vựng
  assert.equal(p.ok, 2);                                      // hai thẻ 日
  assert.equal(p.todo, 2);                                    // 本, 水
  assert.equal(p.none, 1);                                    // 鿿 (KanjiVG không có)
  assert.deepEqual(Array.from(p.codes).sort(), ['0672c', '06c34']);   // chỉ chữ còn thiếu, không tải lại 日
});
test('kvgPlan: tải xong thì không còn gì để tải', () => {
  KVG.have.add('06c34'); KVG.have.add('0672c');
  const p = app.run('kvgPlan()');
  assert.equal(p.todo, 0); assert.equal(p.ok, 4); assert.equal(p.codes.length, 0);
});

test('data/kanji_strokes.txt: số nét khớp số đường nét trong file KanjiVG, không chữ nào lặp', () => {
  const seen = new Set();
  for (const line of fs.readFileSync(path.join(ROOT, 'data/kanji_strokes.txt'), 'utf8').trim().split('\n')) {
    const [n, cs] = line.split('\t');
    for (const ch of cs) {
      assert.ok(!seen.has(ch), ch + ' lặp'); seen.add(ch);
      const svg = fs.readFileSync(path.join(DIR, app.run('kvgCode')(ch) + '.svg'), 'utf8');
      assert.equal((svg.match(/<path /g) || []).length, +n, ch);
    }
  }
  assert.ok(seen.size > 6000 && seen.has('曜') && seen.has('鬱'));
});
test('strokeText: 1 kanji lấy số nhập tay hoặc KanjiVG; nhiều kanji "a - b"; ngoài KanjiVG để trống', () => {
  app.run("KSTROKES = new Map([['日', 4], ['本', 5], ['食', 9], ['曜', 18]])");
  const st = app.run('strokeText');
  assert.equal(st({ character: '曜' }), 18);                        // không nhập tay → KanjiVG
  assert.equal(st({ character: '曜', stroke_count: 17 }), 17);      // nhập tay → giữ nguyên
  assert.equal(st({ character: '日本' }), '4 - 5');                  // từ ghép: từng chữ, không cộng tổng
  assert.equal(st({ character: '日本', stroke_count: 9 }), '4 - 5');
  assert.equal(st({ character: '食べる' }), 9);                      // kana không tính
  assert.equal(st({ character: '日鿿' }), '4 - ?');                  // một chữ ngoài KanjiVG trong từ ghép
  assert.equal(st({ character: '鿿' }), '');                         // ngoài KanjiVG → trống
  assert.equal(st({ character: '鿿鿾' }), '');
  assert.equal(st({ character: 'あい' }), '');
  app.run('KSTROKES = null');
  assert.equal(st({ character: '曜' }), '');                         // bảng chưa nạp xong → trống, không lỗi
});
