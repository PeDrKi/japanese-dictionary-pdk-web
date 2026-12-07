import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadApp, ROOT } from '../helpers/load.mjs';

// Phòng thi thử v3.91: nhãn, nhập file (csv/xlsx), link chia sẻ
const app = loadApp(['core', 'data', 'conflict', 'fx', 'ui', 'exam', 'exambank', 'eximport', 'examshare'],
  { DecompressionStream, location: { search: '?thi=0123456789abcdef01234567', origin: 'https://app.test', pathname: '/index.html', hash: '' } });
const f = n => app.run(n);
const J = v => JSON.parse(JSON.stringify(v));   // đưa kết quả từ vm về cùng "realm" để deepEqual

// ── nhãn ──
test('exParseTags: tách theo , ; xuống dòng, gọn khoảng trắng, bỏ rỗng, bỏ trùng không phân biệt hoa thường', () => {
  const p = f('exParseTags');
  assert.deepEqual(J(p('  ngữ pháp ,N3;; kanji\nNgữ  Pháp , ')), ['ngữ pháp', 'N3', 'kanji']);
  assert.deepEqual(J(p(['a', ' A ', 'b'])), ['a', 'b']);
  assert.deepEqual(J(p('')), []); assert.deepEqual(J(p(null)), []); assert.deepEqual(J(p('、，')), []);
});
test('exValidateTags: tối đa 10 nhãn, mỗi nhãn tối đa 30 ký tự', () => {
  const v = f('exValidateTags');
  assert.equal(v(['a', 'b']), ''); assert.equal(v([]), '');
  assert.match(v(Array.from({ length: 11 }, (_, i) => 't' + i)), /tối đa 10/);
  assert.equal(v(['x'.repeat(30)]), ''); assert.match(v(['x'.repeat(31)]), /30 ký tự/);
});
test('exAllTags / exFilterTag / exHasTag / exCopyQ giữ nhãn', () => {
  const bank = [{ tags: ['N3', 'ngữ pháp'] }, { tags: ['n3'] }, { tags: [] }, {}];
  assert.deepEqual(J(f('exAllTags')(bank)), [{ tag: 'N3', n: 2 }, { tag: 'ngữ pháp', n: 1 }]);
  assert.equal(f('exFilterTag')(bank, 'N3').length, 2); assert.equal(f('exFilterTag')(bank, '').length, 4); assert.equal(f('exFilterTag')(bank, 'kanji').length, 0);
  const c = f('exCopyQ')({ question: 'q', options: ['a', 'b'], correct: [0], tags: [' x ', 'X'] });
  assert.deepEqual(J(c.tags), ['x']);
  assert.equal('tags' in f('exCopyQ')({ question: 'q', options: ['a', 'b'], correct: [0] }), false);
});

// ── CSV ──
test('exParseCsv: BOM, ngoặc kép, ngoặc kép đôi, xuống dòng trong ô, CRLF, dòng cuối không có xuống dòng', () => {
  const r = J(f('exParseCsv')('﻿a,b,c\r\n"x, y","z ""q""","l1\nl2"\r\n1,2,3'));
  assert.deepEqual(r, [['a', 'b', 'c'], ['x, y', 'z "q"', 'l1\nl2'], ['1', '2', '3']]);
});
test('exParseCsv: tự nhận dấu ; và Tab (Excel tiếng Việt hay xuất dấu ;)', () => {
  assert.deepEqual(J(f('exParseCsv')('a;b;c\n1;2,5;3')), [['a', 'b', 'c'], ['1', '2,5', '3']]);
  assert.deepEqual(J(f('exParseCsv')('a\tb\n1\t2\n')), [['a', 'b'], ['1', '2']]);
});

// ── từng ô ──
test('exKey: bỏ dấu, chữ thường', () => { assert.equal(f('exKey')('  Đáp án   ĐÚNG! '), 'dap an dung'); assert.equal(f('exKey')('Mức độ'), 'muc do'); });
test('exParseCorrect: chữ cái, số, nhiều đáp án; sai thì báo lỗi', () => {
  const c = x => J(f('exParseCorrect')(x));
  assert.deepEqual(c('B'), { idx: [1] }); assert.deepEqual(c('a, c'), { idx: [0, 2] }); assert.deepEqual(c('AC'), { idx: [0, 2] });
  assert.deepEqual(c('1;3'), { idx: [0, 2] }); assert.deepEqual(c('d/a'), { idx: [0, 3] }); assert.deepEqual(c('2.0'), { idx: [1] }); assert.deepEqual(c('B,B'), { idx: [1] });
  assert.match(c('').err, /chưa ghi/); assert.match(c('E').err, /không hợp lệ/); assert.match(c('đúng').err, /không hợp lệ/);
});
test('exParseLevel: tên tiếng Việt/Anh, số 1–4, trống = chưa gán, sai thì báo lỗi', () => {
  const l = x => J(f('exParseLevel')(x));
  assert.deepEqual(l(''), { v: null }); assert.equal(l('Dễ').v, 1); assert.equal(l('trung bình').v, 2); assert.equal(l('KHÓ').v, 3); assert.equal(l('Rất khó').v, 4);
  assert.equal(l('3').v, 3); assert.equal(l('2.0').v, 2); assert.equal(l('easy').v, 1); assert.match(l('siêu').err, /không hợp lệ/); assert.match(l('5').err, /không hợp lệ/);
});

// ── cả bảng ──
const HEAD = ['Đề thi', 'Câu hỏi', 'A', 'B', 'C', 'D', 'Đáp án đúng', 'Giải thích', 'Mức độ', 'Nhãn'];
test('exImportParse: dòng hợp lệ → câu chuẩn hoá (nén lựa chọn trống, đánh lại đáp án, mức, nhãn)', () => {
  const r = J(f('exImportParse')([HEAD, ['Đề 1', ' 猫? ', 'chó', 'mèo', '', '', 'B', ' gt ', 'Dễ', 'từ vựng; N5'], ['', 'Q2', 'x', '', 'z', '', 'C', '', '', '']]));
  assert.equal(r.error, ''); assert.equal(r.items.length, 2);
  assert.deepEqual(r.items[0].q, { question: '猫?', options: ['chó', 'mèo'], correct: [1], explanation: 'gt', difficulty: 1, tags: ['từ vựng', 'N5'] });
  assert.equal(r.items[0].exam, 'Đề 1'); assert.equal(r.items[0].line, 2);
  assert.deepEqual(r.items[1].q, { question: 'Q2', options: ['x', 'z'], correct: [1], explanation: '', difficulty: null, tags: [] });   // cột B trống → nén, C thành chỉ số 1
});
test('exImportParse: nhận cột không phân biệt dấu/hoa thường/thứ tự; bỏ dòng trống; dòng đầu có thể sau vài dòng trống', () => {
  const r = J(f('exImportParse')([[], ['', ''], ['DAP AN DUNG', 'b', 'cau hoi', 'A', 'MUC DO', 'Tags'], ['B', 'no', 'Q?', 'yes', '2', 'k'], ['', '', '', '', '', ''], ['A', 'n', 'Q2?', 'y', '', '']]));
  assert.equal(r.error, ''); assert.equal(r.items.length, 2); assert.deepEqual(r.items[0].q.options, ['yes', 'no']); assert.deepEqual(r.items[0].q.correct, [1]); assert.equal(r.items[0].q.difficulty, 2);
  assert.equal(r.items[0].line, 4); assert.equal(r.items[1].line, 6);
});
test('exImportParse: thiếu cột bắt buộc / file trống / chỉ có tiêu đề', () => {
  assert.match(J(f('exImportParse')([['Câu hỏi', 'A', 'B'], ['x', 'a', 'b']])).error, /Đáp án đúng/);
  assert.match(J(f('exImportParse')([])).error, /trống/); assert.match(J(f('exImportParse')([['', '']])).error, /trống/);
  assert.match(J(f('exImportParse')([HEAD])).error, /chưa có câu hỏi/);
});
test('exImportParse: báo lỗi theo từng dòng, các dòng khác vẫn dùng được', () => {
  const r = J(f('exImportParse')([HEAD,
    ['', '', 'a', 'b', '', '', 'A', '', '', ''],                  // 2 thiếu câu hỏi
    ['', 'q', 'a', 'b', '', '', 'C', '', '', ''],                 // 3 đáp án đúng trỏ vào ô trống
    ['', 'q', 'a', 'a', '', '', 'A', '', '', ''],                 // 4 lựa chọn trùng
    ['', 'q', 'a', 'b', 'c', '', 'A,B,C', '', '', ''],            // 5 3 đáp án đúng
    ['', 'q', 'a', 'b', '', '', 'A,B', '', '', ''],               // 6 không còn lựa chọn sai
    ['', 'q', 'a', 'b', '', '', 'A', '', 'siêu', ''],             // 7 mức sai
    ['', 'q', 'a', 'b', '', '', 'A', '', '', 'x'.repeat(31)],     // 8 nhãn quá dài
    ['', 'q', 'a', 'b', '', '', 'A', '', '', ''],                 // 9 ĐÚNG
    ['d'.repeat(121), 'q', 'a', 'b', '', '', 'A', '', '', ''],    // 10 tên đề dài
    ['', 'q', 'a', 'b', '', '', '?', '', '', '']]));              // 11 đáp án lạ
  assert.equal(r.items.length, 10);
  const bad = r.items.filter(i => i.error).map(i => i.line), good = r.items.filter(i => i.q).map(i => i.line);
  assert.deepEqual(bad, [2, 3, 4, 5, 6, 7, 8, 10, 11]); assert.deepEqual(good, [9]);
  assert.match(r.items[1].error, /ô lựa chọn C đang trống/); assert.match(r.items[0].error, /nội dung/); assert.match(r.items[5].error, /mức độ/);
});
test('exImportGroups: gom theo tên đề, dòng trống tên → tên mặc định; đề >200 câu bị đánh dấu lỗi', () => {
  const items = [{ exam: 'A', q: { question: '1' } }, { exam: '', q: { question: '2' } }, { exam: 'A', q: { question: '3' } }, { exam: 'B', q: null }];
  const g = J(f('exImportGroups')(items, 'tên file'));
  assert.deepEqual(g.map(x => [x.title, x.questions.length, x.error]), [['A', 2, ''], ['tên file', 1, '']]);
  const big = Array.from({ length: 201 }, () => ({ exam: 'X', q: { question: 'q' } }));
  assert.match(J(f('exImportGroups')(big, 't'))[0].error, /200/);
});
test('exImportDedupe: bỏ câu trùng với ngân hàng và trùng ngay trong file', () => {
  const Q = (q, o) => ({ question: q, options: o });
  const r = J(f('exImportDedupe')([Q('a', ['1', '2']), Q('a', ['2', '1']), Q('b', ['1', '2']), Q('c', ['1', '2'])], [Q('b', ['2', '1'])]));
  assert.deepEqual(r.fresh.map(q => q.question), ['a', 'c']); assert.equal(r.dup, 2);
});

// ── .xlsx ──
const read = async name => { const b = fs.readFileSync(path.join(ROOT, name)); return app.get('exReadXlsx')(new Uint8Array(b)); };
test('đọc file mẫu .xlsx (templates/mau-cau-hoi.xlsx): đúng sheet, 4 câu hợp lệ, đúng mức/nhãn/đáp án', async () => {
  const x = await read('templates/mau-cau-hoi.xlsx');
  assert.equal(x.sheet, 'Câu hỏi');
  const r = J(f('exImportParse')(J(x.rows)));
  assert.equal(r.error, ''); assert.equal(r.items.length, 4); assert.ok(r.items.every(i => i.q && i.exam === 'Đề mẫu N5'), JSON.stringify(r.items.filter(i => i.error)));
  assert.deepEqual(r.items.map(i => i.q.difficulty), [1, 2, 1, 3]); assert.deepEqual(r.items[1].q.correct, [0, 2]); assert.deepEqual(r.items[0].q.tags, ['từ vựng', 'N5']);
});
test('đọc file .xlsx kiểu Excel (shared strings, rPh, chữ nhiều đoạn, ô số, dòng/ô thiếu, sheet đúng tên không phải sheet đầu)', async () => {
  const x = await read('tests/fixtures/excel-like.xlsx');
  assert.equal(x.sheet, 'Câu hỏi');
  const rows = J(x.rows);
  assert.equal(rows[1][0], 'Từ 猫 nghĩa là gì?');                         // chữ nhiều đoạn được nối
  assert.equal(rows[2][0], '日本');                                        // phiên âm rPh KHÔNG bị lẫn vào
  assert.equal(rows[2][6], '2');                                           // ô số
  assert.equal(rows[5][0], 'A & B <đúng>?');                               // &amp; &lt; &gt; được giải mã; dòng 4,5 thiếu vẫn đúng số dòng
  const r = J(f('exImportParse')(rows));
  assert.equal(r.error, ''); assert.deepEqual(r.items.map(i => [i.line, !!i.q, i.q && i.q.difficulty]), [[2, true, null], [3, true, 2], [6, true, 3]]);
  assert.deepEqual(r.items[2].q.correct, [0, 2]);
});
test('đọc .xlsx: file hỏng / không phải zip → báo lỗi tiếng Việt', async () => {
  await assert.rejects(() => app.get('exReadXlsx')(new Uint8Array([1, 2, 3, 4, 5])), /không phải file .xlsx|zip/i);
  const z = fs.readFileSync(path.join(ROOT, 'tests/fixtures/excel-like.xlsx')); const cut = new Uint8Array(z.subarray(0, 40));
  await assert.rejects(() => app.get('exReadXlsx')(cut));
});

// ── link chia sẻ ──
test('exSharedToken: chỉ nhận mã 24 ký tự hex; exShareLink dựng đúng địa chỉ', () => {
  assert.equal(f('exSharedToken')(), '0123456789abcdef01234567');
  assert.equal(f('exShareLink')('0123456789abcdef01234567'), 'https://app.test/index.html?thi=0123456789abcdef01234567');
  const other = loadApp(['core', 'data', 'conflict', 'fx', 'ui', 'exam', 'exambank', 'eximport', 'examshare'], { location: { search: '?thi=XYZ', origin: 'x', pathname: '/', hash: '' } });
  assert.equal(other.run('exSharedToken')(), '');
});
