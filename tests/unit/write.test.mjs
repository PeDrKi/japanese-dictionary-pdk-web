import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from '../helpers/load.mjs';

const app = loadApp(['core', 'data', 'conflict', 'fx', 'ui', 'compound', 'kanjivg', 'write']);
const grade = (u, i, ref, thr) => app.run('wrGradeOne')(u, i, ref, thr).s;
const seg = (x0, y0, x1, y1, n = 12) => Array.from({ length: n }, (_, k) => [x0 + (x1 - x0) * k / (n - 1), y0 + (y1 - y0) * k / (n - 1)]);
// chữ "十" giả: nét 1 ngang trái → phải, nét 2 dọc trên → dưới
const REF = [seg(20, 55, 90, 55), seg(55, 15, 55, 95)];
const jitter = (p, d = 1.5) => p.map(([x, y], k) => [x + Math.sin(k * 1.7) * d, y + Math.cos(k * 2.3) * d]);

test('wrGradeOne: nét đúng (có run tay nhẹ) → ok', () => {
  assert.equal(grade(jitter(REF[0]), 0, REF), 'ok');
  assert.equal(grade(jitter(REF[1]), 1, REF), 'ok');
});
test('wrGradeOne: viết ngược chiều → rev; viết nét khác vào chỗ này → order; hình lạ → bad; thừa nét → extra', () => {
  assert.equal(grade(REF[0].slice().reverse(), 0, REF), 'rev');
  assert.equal(grade(REF[1], 0, REF), 'order');
  assert.equal(grade(seg(10, 10, 30, 30), 0, REF), 'bad');
  assert.equal(grade(REF[0], 2, REF), 'extra');
});
test('wrGradeOne: hai nét ngắn sát nhau đều dưới ngưỡng — khớp nét kia tốt hơn hẳn thì báo sai thứ tự', () => {
  const ref = [seg(30, 40, 40, 44), seg(30, 48, 40, 52)];          // như nét 6/7 của 曜: cách nhau vài điểm
  assert.equal(grade(ref[1], 0, ref), 'order');
  assert.equal(grade(jitter(ref[0], 0.5), 0, ref), 'ok');
});
test('wrGradeOne: ngưỡng chặt hơn thì từ chối nét lệch nhiều', () => {
  const off = REF[0].map(([x, y]) => [x, y + 14]);
  assert.equal(grade(off, 0, REF, 20), 'ok');
  assert.notEqual(grade(off, 0, REF, 12), 'ok');
});
test('wrEligible: chỉ nhận thẻ mà mọi ký tự đều có thể có nét KanjiVG', () => {
  const ok = app.run('wrEligible');
  assert.equal(ok({ character: '日' }), true);
  assert.equal(ok({ character: '食べる' }), true);
  assert.equal(ok({ character: 'ABC' }), false);
  assert.equal(ok({ character: '人々' }), false);                  // 々 nằm ngoài phạm vi dữ liệu nét
  assert.equal(ok({ character: '' }), false);
});
test('wrEligible: khi đã nạp bảng nét → chỉ nhận chữ có dữ liệu nét thật (kanji trong bảng, kana trong WR_KANA)', () => {
  app.run("KSTROKES = new Map([['日', 4], ['食', 9]])");
  try {
    const ok = app.run('wrEligible');
    assert.equal(ok({ character: '日' }), true);
    assert.equal(ok({ character: '食べる' }), true);      // べ る có file nét
    assert.equal(ok({ character: '鬱' }), false);          // kanji không có trong bảng
    assert.equal(ok({ character: '日゠食' }), false);      // ゠ (U+30A0) không có file nét
    assert.equal(ok({ character: '人々' }), false);        // 々 không có trong bảng
    assert.equal(ok({ character: 'A日' }), false);
  } finally { app.run('KSTROKES = null'); }
});
test('wrDot: chạm ngắn chỉ thành nét khi chữ có nét ngắn; chấm đúng nếu chạm đúng chỗ', () => {
  const short = [[60, 20], [62, 24], [64, 27]];            // nét ngắn kiểu 丶
  const ref = [REF[0], REF[1], short];
  const d = app.run('wrDot');
  assert.equal(d([50, 50], REF), null);                               // chữ không có nét ngắn → bỏ qua chạm
  const u = d([62, 23.5], ref);
  assert.ok(u && u.length === 3);
  assert.equal(grade(u, 2, ref), 'ok');                               // chạm đúng chỗ nét ngắn → đúng
  assert.notEqual(grade(d([20, 90], ref), 2, ref), 'ok');             // chạm xa chỗ nét ngắn → không đúng
});
