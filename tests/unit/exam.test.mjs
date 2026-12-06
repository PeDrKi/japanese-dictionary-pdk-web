import test from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from '../helpers/load.mjs';

const app = loadApp(['core', 'data', 'conflict', 'fx', 'ui', 'exam']);
const f = n => app.run(n);
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };   // bộ "ngẫu nhiên" giả, lặp lại được
const Q = (o, c, extra = {}) => ({ question: 'Q', options: o, correct: c, explanation: '', ...extra });

test('exNormalize: cắt khoảng trắng, bỏ lựa chọn trống và đánh số lại đáp án đúng', () => {
  const r = f('exNormalize')({ question: '  Hỏi ', options: ['  A ', '', 'B', '   ', 'C'], correct: [2, 4, 1, 9], explanation: ' gt ' });
  assert.deepEqual(JSON.parse(JSON.stringify(r)), { question: 'Hỏi', options: ['A', 'B', 'C'], correct: [1, 2], explanation: 'gt', difficulty: null });
});
test('exValidateQuestion: 2–4 lựa chọn, 1–2 đáp án đúng, luôn còn ≥1 lựa chọn sai', () => {
  const v = (o, c, q = 'Q') => f('exValidateQuestion')({ question: q, options: o, correct: c, explanation: '' });
  assert.equal(v(['a', 'b'], [0]), '');
  assert.equal(v(['a', 'b', 'c'], [0, 2]), '');
  assert.equal(v(['a', 'b', 'c', 'd'], [1, 3]), '');
  assert.match(v(['a'], [0]), /2–4/);
  assert.match(v(['a', 'b', 'c', 'd', 'e'], [0]), /2–4/);
  assert.match(v(['a', 'b'], []), /đáp án đúng/);
  assert.match(v(['a', 'b'], [0, 1]), /ít nhất 1 lựa chọn sai/);
  assert.match(v(['a', 'b', 'c', 'd'], [0, 1, 2]), /tối đa 2/);
  assert.match(v(['a', 'a'], [0]), /trùng/);
  assert.match(v(['a', 'b'], [0], ''), /nội dung/);
});
test('exValidate: tên đề, số phút, số câu; báo đúng vị trí câu lỗi', () => {
  const ok = { id: null, title: ' Đề 1 ', description: '', time_limit_min: '', show_count: true, shuffle_questions: false, shuffle_options: true, questions: [Q(['a', 'b'], [0])] };
  const r = f('exValidate')(ok);
  assert.equal(r.error, ''); assert.equal(r.payload.title, 'Đề 1'); assert.equal(r.payload.time_limit_min, null); assert.equal(r.payload.id, undefined); assert.equal(r.payload.shuffle_options, true);
  assert.equal(f('exValidate')({ ...ok, time_limit_min: '30' }).payload.time_limit_min, 30);
  assert.match(f('exValidate')({ ...ok, title: '  ' }).error, /tên đề/i);
  for (const bad of ['0', '301', '1.5', 'abc', '-3']) assert.match(f('exValidate')({ ...ok, time_limit_min: bad }).error, /phút/, bad);
  assert.match(f('exValidate')({ ...ok, questions: [] }).error, /ít nhất 1 câu/);
  const e = f('exValidate')({ ...ok, questions: [Q(['a', 'b'], [0]), Q(['x', 'y'], [])] });
  assert.equal(e.at, 1); assert.match(e.error, /^Câu 2:/);
  assert.equal(f('exValidate')({ ...ok, id: 'abc' }).payload.id, 'abc');
  // lựa chọn trống được bỏ đi trước khi kiểm tra
  assert.equal(f('exValidate')({ ...ok, questions: [Q(['a', '', 'b'], [2])] }).payload.questions[0].correct[0], 1);
});
test('exGrade: phải chọn đủ và chỉ các đáp án đúng (không cộng điểm một phần)', () => {
  const one = { o: ['a', 'b', 'c'], c: [1] }, two = { o: ['a', 'b', 'c', 'd'], c: [0, 2] }, g = f('exGrade');
  assert.equal(g(one, [1]), true); assert.equal(g(one, [0]), false); assert.equal(g(one, []), false); assert.equal(g(one, [0, 1]), false);
  assert.equal(g(two, [2, 0]), true, 'thứ tự bấm không quan trọng');
  assert.equal(g(two, [0]), false, 'thiếu 1 đáp án đúng → sai');
  assert.equal(g(two, [0, 1]), false, 'có 1 đáp án sai → sai');
  assert.equal(g(two, [0, 2, 3]), false);
});
test('exToggle / exMaxPick: giới hạn số lựa chọn, vượt quá thì thay lựa chọn cũ nhất', () => {
  const t0 = f('exToggle'), t = (...a) => JSON.parse(JSON.stringify(t0(...a)));
  assert.deepEqual(t([], 1, 1), [1]); assert.deepEqual(t([1], 2, 1), [2]); assert.deepEqual(t([2], 2, 1), []);
  assert.deepEqual(t([0], 2, 2), [0, 2]); assert.deepEqual(t([0, 2], 3, 2), [2, 3]); assert.deepEqual(t([0, 2], 0, 2), [2]);
  const m = f('exMaxPick');
  assert.equal(m({ o: ['a', 'b', 'c'], c: [1] }, true), 1);
  assert.equal(m({ o: ['a', 'b', 'c'], c: [0, 1] }, true), 2);
  assert.equal(m({ o: ['a', 'b', 'c'], c: [1] }, false), 2, 'ẩn "Chọn N" → không lộ số đáp án đúng');
  assert.equal(m({ o: ['a', 'b'], c: [1] }, false), 2);
});
test('exBuildRun: không trộn → giữ nguyên; trộn → vẫn chấm đúng theo nội dung lựa chọn', () => {
  const qs = [Q(['A', 'B', 'C', 'D'], [1, 3], { question: 'q1', explanation: 'e1' }), Q(['X', 'Y'], [0], { question: 'q2' }), Q(['M', 'N', 'O'], [2], { question: 'q3' })];
  const plain = f('exBuildRun')({ shuffle_questions: false, shuffle_options: false }, qs);
  assert.deepEqual(plain.map(i => i.q), ['q1', 'q2', 'q3']); assert.deepEqual(JSON.parse(JSON.stringify(plain[0])), { q: 'q1', o: ['A', 'B', 'C', 'D'], c: [1, 3], e: 'e1', d: null });
  for (let s = 1; s <= 25; s++) {
    let x = s * 7919; const rnd = () => ((x = (x * 48271) % 2147483647) / 2147483647);
    const run = f('exBuildRun')({ shuffle_questions: true, shuffle_options: true }, qs, rnd);
    assert.deepEqual(run.map(i => i.q).sort(), ['q1', 'q2', 'q3']);
    const right = { q1: ['B', 'D'], q2: ['X'], q3: ['O'] };
    for (const it of run) { assert.deepEqual([...it.c.map(k => it.o[k])].sort(), right[it.q]); assert.deepEqual([...it.c], [...it.c].sort((a, b) => a - b)); assert.equal(new Set(it.o).size, it.o.length); }
  }
  assert.deepEqual(qs[0].options, ['A', 'B', 'C', 'D'], 'không làm thay đổi đề gốc');
});
test('exShuffle: giữ đủ phần tử và không đổi mảng gốc', () => {
  const a = [1, 2, 3, 4, 5], r = f('exShuffle')(a, seq(0.9, 0.1, 0.5));
  assert.deepEqual([...r].sort(), [1, 2, 3, 4, 5]); assert.deepEqual(a, [1, 2, 3, 4, 5]);
});
test('exScore / exDetail / exDetailOk', () => {
  const items = [{ q: 'a', o: ['1', '2', '3'], c: [0], e: '' }, { q: 'b', o: ['1', '2', '3', '4'], c: [1, 2], e: 'gt' }, { q: 'c', o: ['1', '2'], c: [1], e: '' }];
  const ans = [[0], [2, 1], []];
  assert.equal(f('exScore')(items, ans), 2);
  const d = JSON.parse(JSON.stringify(f('exDetail')(items, ans)));
  assert.deepEqual(d[1], { q: 'b', o: ['1', '2', '3', '4'], c: [1, 2], a: [1, 2], e: 'gt', d: null });
  assert.deepEqual(d.map(x => f('exDetailOk')(x)), [true, true, false]);
});
test('exFmtDur / exPct', () => {
  assert.equal(f('exFmtDur')(0), '0:00'); assert.equal(f('exFmtDur')(65), '1:05'); assert.equal(f('exFmtDur')(3725), '1:02:05'); assert.equal(f('exFmtDur')(-5), '0:00');
  assert.equal(f('exPct')(7, 10), 70); assert.equal(f('exPct')(1, 3), 33); assert.equal(f('exPct')(0, 0), 0);
});

// ── v3.90: mức độ + ngân hàng ──
const J = x => JSON.parse(JSON.stringify(x));
test('exLevel / exLevelName: chỉ nhận 1–4, còn lại là chưa gán', () => {
  const l = f('exLevel');
  assert.equal(l(1), 1); assert.equal(l('3'), 3); assert.equal(l(4), 4);
  for (const bad of [0, 5, -1, 1.5, '', null, undefined, 'x']) assert.equal(l(bad), null, String(bad));
  assert.equal(f('exLevelName')(2), 'Trung bình'); assert.equal(f('exLevelName')(4), 'Rất khó'); assert.equal(f('exLevelName')(null), 'Chưa gán');
});
test('exAutoLevel: trung bình các câu đã gán, làm tròn lên .5, bỏ qua câu chưa gán', () => {
  const a = f('exAutoLevel');
  assert.equal(a([]), null); assert.equal(a([null, null]), null);
  assert.equal(a([1, 1, 1]), 1); assert.equal(a([4, 4]), 4); assert.equal(a([1, 2]), 2, '1.5 → 2'); assert.equal(a([1, 4]), 3, '2.5 → 3');
  assert.equal(a([1, 1, 2]), 1); assert.equal(a([1, null, 3]), 2, 'câu chưa gán không kéo mức xuống');
  assert.equal(f('exExamLevel')({ difficulty: 4 }, [1, 1]), 4, 'đề chọn tay thì dùng mức đã chọn');
  assert.equal(f('exExamLevel')({ difficulty: null }, [1, 3]), 2); assert.equal(f('exExamLevel')({}, []), null);
});
test('exNormalize / exValidate giữ mức độ (câu + đề)', () => {
  assert.equal(f('exNormalize')({ question: 'q', options: ['a', 'b'], correct: [0], difficulty: '3' }).difficulty, 3);
  assert.equal(f('exNormalize')({ question: 'q', options: ['a', 'b'], correct: [0], difficulty: 9 }).difficulty, null);
  const ed = { id: null, title: 'T', description: '', time_limit_min: '', show_count: true, shuffle_questions: false, shuffle_options: false, difficulty: 2,
    questions: [{ question: 'q', options: ['a', 'b'], correct: [0], explanation: '', difficulty: 4 }, { question: 'q2', options: ['a', 'b'], correct: [1], explanation: '' }] };
  const r = J(f('exValidate')(ed));
  assert.equal(r.error, ''); assert.equal(r.payload.difficulty, 2); assert.deepEqual(r.payload.questions.map(q => q.difficulty), [4, null]);
  assert.equal(J(f('exValidate')({ ...ed, difficulty: null })).payload.difficulty, null);
  assert.equal(J(f('exValidate')({ ...ed, difficulty: 7 })).payload.difficulty, null, 'mức đề ngoài 1–4 bị bỏ về tự tính');
});
test('exBuildRun / exDetail mang theo mức độ của từng câu', () => {
  const qs = [Q(['a', 'b'], [0], { question: 'q1', difficulty: 3 }), Q(['x', 'y'], [1], { question: 'q2' })];
  const run = f('exBuildRun')({ shuffle_questions: false, shuffle_options: false }, qs);
  assert.deepEqual(run.map(i => i.d), [3, null]);
  assert.deepEqual(J(f('exDetail')(run, [[0], []])).map(d => d.d), [3, null]);
});
test('exLevelStats: đúng/tổng theo mức; bài không gán mức nào → không có thống kê', () => {
  const D = (d, ok) => ({ q: 'q', o: ['a', 'b'], c: [0], a: ok ? [0] : [1], e: '', d });
  const st = J(f('exLevelStats')([D(1, true), D(1, true), D(1, false), D(3, false), D(null, true), D(4, true)]));
  assert.deepEqual(st, [{ v: 1, total: 3, ok: 2 }, { v: 3, total: 1, ok: 0 }, { v: 4, total: 1, ok: 1 }, { v: 0, total: 1, ok: 1 }]);
  assert.deepEqual(J(f('exLevelStats')([D(null, true), D(undefined, false)])), []);   // bài cũ (trước v3.90) không có d
});
test('exFilterLevels / exLevelCounts', () => {
  const qs = [{ difficulty: 1 }, { difficulty: 2 }, { difficulty: null }, { difficulty: 2 }, {}];
  assert.deepEqual(J(f('exLevelCounts')(qs)), { 0: 2, 1: 1, 2: 2, 3: 0, 4: 0 });
  assert.equal(f('exFilterLevels')(qs, new Set([2])).length, 2);
  assert.equal(f('exFilterLevels')(qs, new Set([0, 1])).length, 3, '0 = chưa gán');
  assert.equal(f('exFilterLevels')(qs, new Set()).length, 0);
});
test('exDraw: bốc đúng số câu mỗi mức, không trùng, báo thiếu; chưa gán mức không bị bốc', () => {
  const bank = []; for (let i = 0; i < 5; i++) bank.push({ question: 'e' + i, difficulty: 1 }); for (let i = 0; i < 2; i++) bank.push({ question: 'h' + i, difficulty: 3 }); bank.push({ question: 'u', difficulty: null });
  for (let s = 1; s <= 20; s++) {
    let x = s * 104729; const rnd = () => ((x = (x * 48271) % 2147483647) / 2147483647);
    const r = f('exDraw')(bank, { 1: 3, 2: 0, 3: 2, 4: 0 }, rnd), names = r.picked.map(q => q.question);
    assert.equal(names.length, 5); assert.equal(new Set(names).size, 5);
    assert.equal(names.filter(n => n.startsWith('e')).length, 3); assert.equal(names.filter(n => n.startsWith('h')).length, 2); assert.ok(!names.includes('u'));
    assert.deepEqual(J(r.short), {});
  }
  const r = J(f('exDraw')(bank, { 1: 9, 2: 2, 3: 1, 4: 0 }));
  assert.equal(r.picked.length, 5 + 1); assert.deepEqual(r.short, { 1: 4, 2: 2 });
  assert.equal(f('exDraw')(bank, { 1: -3, 2: 'x', 3: 1.9, 4: null }).picked.length, 1, 'số âm / không hợp lệ → 0, số lẻ làm tròn xuống');
});
test('exQKey / exCopyQ: nhận diện câu trùng không phụ thuộc thứ tự lựa chọn; bản sao không dính bank_id', () => {
  const k = f('exQKey');
  assert.equal(k({ question: ' Q ', options: ['a', 'b'] }), k({ question: 'Q', options: ['b', ' a'] }));
  assert.notEqual(k({ question: 'Q', options: ['a', 'b'] }), k({ question: 'Q2', options: ['a', 'b'] }));
  assert.notEqual(k({ question: 'Q', options: ['a', 'b'] }), k({ question: 'Q', options: ['a', 'c'] }));
  const src = { id: 'x', bank_id: 'y', user_id: 'u', question: 'q', options: ['a', 'b'], correct: [1], explanation: null, difficulty: 2, created_at: 't' };
  const c = J(f('exCopyQ')(src));
  assert.deepEqual(c, { question: 'q', options: ['a', 'b'], correct: [1], explanation: '', difficulty: 2 });
  c.options.push('z'); assert.equal(src.options.length, 2);
});
