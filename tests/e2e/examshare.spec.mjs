import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEED } from './seed.mjs';
// Phòng thi thử v3.91: nhãn ngân hàng, nhập file (csv/xlsx), chia sẻ đề bằng link công khai
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const U = '11111111-1111-4111-8111-111111111111';
const B = (id, question, options, correct, difficulty, tags, n) => ({ id, user_id: U, question, options, correct, explanation: '', difficulty, tags, created_at: `2026-12-0${1 + (n % 9)}T10:00:0${n % 10}Z`, updated_at: '2026-12-01T10:00:00Z' });
const BANK = [
  B('b1', 'Hỏi 1', ['a', 'b'], [0], 1, ['ngữ pháp', 'N3'], 1), B('b2', 'Hỏi 2', ['a', 'b'], [1], 2, ['ngữ pháp'], 2), B('b3', 'Hỏi 3', ['a', 'b', 'c'], [2], 1, ['kanji', 'N3'], 3),
  B('b4', 'Hỏi 4', ['a', 'b'], [0], 3, [], 4), B('b5', 'Hỏi 5', ['a', 'b'], [1], 2, ['N3'], 5), B('b6', 'Hỏi 6', ['a', 'b'], [0], null, [], 6),
];
const TOK = 'abcdef0123456789abcdef01';
const exam = { id: 'e1', user_id: U, title: 'Đề chia sẻ', description: 'Mô tả đề', time_limit_min: null, show_count: true, shuffle_questions: false, shuffle_options: false, difficulty: null, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' };
const EQ = (i, q, o, c, d) => ({ id: 'q' + i, exam_id: 'e1', user_id: U, position: i, question: q, options: o, correct: c, explanation: 'gt' + i, difficulty: d });
const EXAM_SEED = { exams: [exam], exam_questions: [EQ(1, 'Một?', ['a', 'b'], [0], 1), EQ(2, 'Hai?', ['a', 'b', 'c'], [1, 2], 3), EQ(3, 'Ba?', ['x', 'y'], [1], null)], exam_shares: [{ id: 's1', user_id: U, exam_id: 'e1', token: TOK, created_at: '2026-12-01T00:00:00Z' }] };
const CSV = '﻿Đề thi,Câu hỏi,A,B,C,D,Đáp án đúng,Giải thích,Mức độ,Nhãn\r\n' + [
  ',Câu CSV 1,x,y,,,A,,Dễ,csv; N5', ',Câu CSV 2,x,y,z,,"A,C",gt,Khó,csv', ',Câu lỗi,x,y,,,E,,,', ',,x,y,,,A,,,', ',Câu CSV 1,y,x,,,A,,,'].join('\r\n');

export default async ({ session }) => {
  // ── nhãn ──
  await session({ ...SEED, exam_bank: BANK }, async ({ page, check, db }) => {
    const txt = async sel => (await page.locator(sel).innerText());
    await page.waitForSelector('#view'); await page.click('#tabs [data-tab=more]'); await page.click('[data-act=examOpen]'); await page.waitForSelector('[data-act=exNew]');
    await page.click('[data-act=exTab][data-tab=bank]'); await page.waitForSelector('[data-act=exBEdit]');
    check('hàng chip nhãn: Mọi nhãn + N3 (3) + ngữ pháp (2) + kanji (1)', (await page.locator('[data-act=exBTag]').count()) === 4 && (await txt('#view')).includes('N3 (3)') && (await txt('#view')).includes('ngữ pháp (2)'));
    check('câu có nhãn hiện huy hiệu nhãn', (await page.locator('.ex-tag').count()) === 6);
    await page.click('[data-act=exBTag][data-tag="N3"]'); check('lọc nhãn N3 → 3 câu', (await page.locator('[data-act=exBEdit]').count()) === 3);
    await page.click('[data-act=exBLv][data-v="1"]'); check('nhãn N3 + mức Dễ → 2 câu', (await page.locator('[data-act=exBEdit]').count()) === 2);
    await page.click('[data-act=exBLv][data-v=""]'); await page.click('[data-act=exBTag][data-tag=""]'); check('bỏ lọc → 6 câu', (await page.locator('[data-act=exBEdit]').count()) === 6);
    // sửa nhãn một câu
    await page.click('[data-act=exBEdit][data-id="b2"]'); await page.waitForSelector('[data-f=tags]');
    check('trình sửa: ô nhãn có sẵn "ngữ pháp" + gợi ý các nhãn khác', (await page.inputValue('[data-f=tags]')) === 'ngữ pháp' && (await page.locator('[data-ea=tagadd]').count()) === 2);
    await page.click('[data-ea=tagadd][data-tag="N3"]'); check('bấm gợi ý N3 → thêm vào ô nhãn', (await page.inputValue('[data-f=tags]')) === 'ngữ pháp, N3');
    await page.fill('[data-f=tags]', 'ngữ pháp, N3, Ôn tập;  ôn TẬP'); await page.click('[data-ea=save]'); await page.waitForSelector('[data-act=exBEdit]'); await page.waitForTimeout(300);
    let d = await db(); check('lưu nhãn: gọn + bỏ trùng không phân biệt hoa thường', JSON.stringify(d.exam_bank.find(q => q.id === 'b2').tags) === '["ngữ pháp","N3","Ôn tập"]', JSON.stringify(d.exam_bank.find(q => q.id === 'b2').tags));
    await page.click('[data-act=exBEdit][data-id="b2"]'); await page.waitForSelector('[data-f=tags]');
    await page.fill('[data-f=tags]', Array.from({ length: 11 }, (_, i) => 't' + i).join(',')); await page.click('[data-ea=save]');
    check('11 nhãn → báo lỗi, không lưu', (await txt('.toast')).includes('tối đa 10') && (await db()).exam_bank.find(q => q.id === 'b2').tags.length === 3, await txt('.toast'));
    await page.fill('[data-f=tags]', 'x'.repeat(31)); await page.click('[data-ea=save]'); await page.waitForTimeout(200);
    check('nhãn dài 31 ký tự → báo lỗi', (await txt('.toast')).includes('30 ký tự'), await txt('.toast'));
    await page.click('[data-ea=close]'); await page.waitForTimeout(200); if (await page.locator('#cf-ok').count()) await page.click('#cf-ok');
    await page.waitForSelector('[data-act=exBEdit]');
    // gắn / gỡ nhãn hàng loạt
    for (const id of ['b1', 'b3', 'b4']) await page.click(`[data-act=exBSel][data-id="${id}"]`);
    await page.click('[data-act=exBTagSel]'); await page.waitForSelector('#bt-add');
    check('hộp gắn nhãn: liệt kê nhãn đang có của 3 câu để gỡ', (await page.locator('[data-bt]').count()) === 3);
    await page.fill('#bt-add', 'ôn tập'); await page.click('[data-bt="N3"]'); await page.click('#bt-go'); await page.waitForTimeout(500);
    d = await db(); const t = id => JSON.stringify(d.exam_bank.find(q => q.id === id).tags);
    check('gắn "ôn tập" + gỡ N3 cho 3 câu', t('b1') === '["ngữ pháp","ôn tập"]' && t('b3') === '["kanji","ôn tập"]' && t('b4') === '["ôn tập"]' && t('b5') === '["N3"]', [t('b1'), t('b3'), t('b4')].join(' '));
    // bốc ngẫu nhiên theo nhãn
    await page.click('[data-act=exRandom]'); await page.waitForSelector('#dr-tag');
    check('hộp bốc có chọn nhãn', (await page.locator('#dr-tag option').count()) >= 4);
    await page.selectOption('#dr-tag', 'ngữ pháp'); const av = await page.locator('.ex-av').allInnerTexts();
    check('chọn nhãn "ngữ pháp" → số câu có sẵn đổi theo (Dễ 1, Trung bình 1, Khó 0, Rất khó 0)', av.join('|') === 'có 1 câu|có 1 câu|có 0 câu|có 0 câu', av.join('|'));
    await page.click('.sheet [data-close]');
  }, { name: 'tags' });

  // ── nhập từ file ──
  await session({ ...SEED, exam_bank: BANK, ...{ exams: [], exam_questions: [] } }, async ({ page, check, db }) => {
    const txt = async sel => (await page.locator(sel).innerText());
    await page.waitForSelector('#view'); await page.click('#tabs [data-tab=more]'); await page.click('[data-act=examOpen]'); await page.waitForSelector('[data-act=exNew]');
    await page.click('[data-act=exTab][data-tab=bank]'); await page.waitForSelector('[data-act=exBEdit]');
    await page.click('[data-act=exImportBank]'); await page.waitForSelector('#im-file');
    check('có link tải file mẫu .xlsx và .csv, tải được thật', (await page.locator('a[href="templates/mau-cau-hoi.xlsx"]').count()) === 1 && (await page.locator('a[href="templates/mau-cau-hoi.csv"]').count()) === 1
      && (await page.request.get(new URL('templates/mau-cau-hoi.xlsx', page.url()).href)).ok() && (await page.request.get(new URL('templates/mau-cau-hoi.csv', page.url()).href)).ok());
    await page.setInputFiles('#im-file', { name: 'hong.csv', mimeType: 'text/csv', buffer: Buffer.from([0xff, 0xfe, 0x41, 0x80, 0x81, 0x82]) });
    await page.waitForFunction(() => /UTF-8/.test(document.querySelector('#im-msg')?.textContent || ''));
    check('file không phải UTF-8 → báo lỗi dễ hiểu', true);
    await page.setInputFiles('#im-file', { name: 'thieu.csv', mimeType: 'text/csv', buffer: Buffer.from('Câu hỏi,A\nx,y\n', 'utf8') });
    await page.waitForFunction(() => /Đáp án đúng/.test(document.querySelector('#im-msg')?.textContent || ''));
    check('thiếu cột bắt buộc → nêu tên cột còn thiếu', (await txt('#im-msg')).includes('“B”') && (await txt('#im-msg')).includes('“Đáp án đúng”'), await txt('#im-msg'));
    await page.setInputFiles('#im-file', { name: 'cau-hoi.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV, 'utf8') });
    await page.waitForSelector('[data-ea=go]');
    const pv = await txt('.full');
    check('xem trước: 2 câu thêm, 1 câu trùng trong file, 2 dòng lỗi (nêu đúng số dòng)', pv.includes('2 câu sẽ được thêm') && pv.includes('bỏ qua 1 câu trùng') && pv.includes('2 dòng lỗi') && pv.includes('Dòng 4:') && pv.includes('Dòng 5:'), pv);
    check('nút nhập ghi đúng số câu', (await txt('[data-ea=go]')).includes('Nhập 2 câu'));
    await page.click('[data-ea=go]'); await page.waitForSelector('[data-act=exBEdit] >> nth=7');
    let d = await db(); const c1 = d.exam_bank.find(q => q.question === 'Câu CSV 1'), c2 = d.exam_bank.find(q => q.question === 'Câu CSV 2');
    check('đã thêm 2 câu vào ngân hàng với mức + nhãn + đáp án', d.exam_bank.length === 8 && c1.difficulty === 1 && JSON.stringify(c1.tags) === '["csv","N5"]' && JSON.stringify(c2.correct) === '[0,2]' && c2.difficulty === 3 && c2.explanation === 'gt');
    // nhập lại cùng file: không thêm gì
    await page.click('[data-act=exImportBank]'); await page.waitForSelector('#im-file');
    await page.setInputFiles('#im-file', { name: 'cau-hoi.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV, 'utf8') }); await page.waitForSelector('[data-ea=go]');
    check('nhập lại cùng file: 0 câu mới, nút nhập bị khóa', (await txt('.full')).includes('0 câu sẽ được thêm') && (await page.locator('[data-ea=go]').isDisabled()));
    await page.click('[data-ea=back]'); await page.waitForSelector('#im-file'); await page.click('.full [data-close]'); await page.waitForSelector('[data-act=exBEdit]');
    // file .xlsx thật (file mẫu) → tạo đề + lưu cả vào ngân hàng
    await page.click('[data-act=exTab][data-tab=exams]'); await page.waitForSelector('[data-act=exImportExams]'); await page.click('[data-act=exImportExams]'); await page.waitForSelector('#im-file');
    check('mở từ tab Đề thi → mặc định chế độ "Tạo đề thi"', (await page.locator('[data-ea=mode][data-m=exams].on').count()) === 1);
    await page.setInputFiles('#im-file', path.join(ROOT, 'templates/mau-cau-hoi.xlsx')); await page.waitForSelector('[data-ea=go]');
    const pv2 = await txt('.full');
    check('xem trước .xlsx: 1 đề "Đề mẫu N5" 4 câu, sheet "Câu hỏi"', pv2.includes('Sẽ tạo 1 đề') && pv2.includes('Đề mẫu N5 — 4 câu') && pv2.includes('sheet “Câu hỏi”'), pv2);
    await page.check('#im-bank'); await page.waitForTimeout(200);
    await page.click('[data-ea=go]'); await page.waitForSelector('[data-act=exStart]');
    d = await db(); const ex = d.exams.find(x => x.title === 'Đề mẫu N5'), qs = ex ? d.exam_questions.filter(q => q.exam_id === ex.id) : [];
    check('đã tạo đề 4 câu giữ mức độ + đáp án', !!ex && qs.length === 4 && qs.map(q => q.difficulty).join() === '1,2,1,3' && JSON.stringify(qs[1].correct) === '[0,2]', JSON.stringify(qs.map(q => q.difficulty)));
    check('và 4 câu mẫu cũng vào ngân hàng (có nhãn)', d.exam_bank.length === 12 && d.exam_bank.filter(q => q.tags.includes('N5')).length === 4, String(d.exam_bank.length));
    check('đề mới hiện trong danh sách', (await txt('#view')).includes('Đề mẫu N5'));
  }, { name: 'import' });

  // ── chia sẻ: chủ đề tạo / thu hồi link ──
  await session({ ...SEED, exams: [exam], exam_questions: EXAM_SEED.exam_questions }, async ({ page, check, db }) => {
    const txt = async sel => (await page.locator(sel).innerText());
    await page.waitForSelector('#view'); await page.click('#tabs [data-tab=more]'); await page.click('[data-act=examOpen]'); await page.waitForSelector('[data-act=exShare]');
    await page.click('[data-act=exShare]'); await page.waitForSelector('#sh-make');
    check('đề chưa chia sẻ: hộp giải thích rõ "không cần tài khoản" + nút Tạo link', (await txt('.sheet')).includes('không cần tài khoản'));
    await page.click('#sh-make'); await page.waitForSelector('#sh-link');
    let d = await db(); const tok = d.exam_shares[0] && d.exam_shares[0].token;
    check('tạo link: có 1 dòng chia sẻ, token 24 ký tự hex, ô link đúng địa chỉ', d.exam_shares.length === 1 && /^[0-9a-f]{24}$/.test(tok) && (await page.inputValue('#sh-link')).endsWith('?thi=' + tok), String(tok));
    await page.click('#sh-copy'); await page.waitForTimeout(200); check('bấm sao chép → có thông báo', /sao chép/i.test(await txt('.toast')), await txt('.toast'));
    await page.click('.sheet [data-close]'); await page.waitForSelector('[data-act=exShare]');
    check('danh sách đề đánh dấu "đang chia sẻ"', (await txt('#view')).includes('đang chia sẻ') && (await page.locator('.ex-shared').count()) === 1);
    await page.click('[data-act=exShare]'); await page.waitForSelector('#sh-stop'); await page.click('#sh-stop'); await page.waitForSelector('#cf-ok'); await page.click('#cf-ok'); await page.waitForSelector('#sh-make');
    check('thu hồi link: xóa dòng chia sẻ, hộp quay về "Tạo link"', (await db()).exam_shares.length === 0);
    await page.click('#sh-make'); await page.waitForSelector('#sh-link'); const tok2 = (await db()).exam_shares[0].token;
    check('tạo lại ra link khác link cũ', tok2 !== tok);
    await page.click('.sheet [data-close]'); await page.waitForSelector('[data-act=exDel]');
    await page.click('[data-act=exDel]'); await page.waitForSelector('#cf-ok'); check('xóa đề có link: cảnh báo link sẽ ngừng hoạt động', (await txt('.sheet')).includes('Link chia sẻ'));
    await page.click('#cf-ok'); await page.waitForTimeout(400);
    check('xóa đề → xóa luôn link', (await db()).exam_shares.length === 0 && (await db()).exams.length === 0);
  }, { name: 'share-owner' });

  // ── chia sẻ: người nhận KHÔNG có tài khoản ──
  await session({ ...SEED, ...EXAM_SEED, signedIn: false }, async ({ page, check, db, errors }) => {
    const txt = async sel => (await page.locator(sel).innerText());
    await page.evaluate(t => { location.href = location.pathname + '?thi=' + t; }, TOK); await page.waitForSelector('#pb-go');
    check('mở link khi chưa đăng nhập: thấy ngay trang đề (không phải màn đăng nhập)', (await txt('.ex-pub')).includes('Đề chia sẻ') && (await txt('.ex-pub')).includes('Mô tả đề') && (await txt('.ex-pub')).includes('3 câu') && (await page.locator('.auth').count()) === 0);
    check('nói rõ không cần tài khoản + không lưu kết quả; không có nút lưu bản sao', (await txt('.ex-pub')).includes('không cần tài khoản') && (await page.locator('#pb-copy').count()) === 0);
    await page.click('#pb-go'); await page.waitForSelector('#ex-go');
    check('hộp bắt đầu có chip chọn mức (Dễ/Khó/Chưa gán)', (await page.locator('[data-lv]').count()) === 3);
    await page.click('#ex-go'); await page.waitForSelector('.ex-opt');
    await page.click('.ex-opt[data-k="0"]'); await page.click('[data-ea=next]'); await page.click('.ex-opt[data-k="1"]'); await page.click('.ex-opt[data-k="2"]'); await page.click('[data-ea=next]'); await page.click('.ex-opt[data-k="1"]');
    await page.click('[data-ea=submit]'); await page.waitForSelector('#cf-ok'); await page.click('#cf-ok'); await page.waitForSelector('.result .score');
    check('làm bài xong: điểm 3/3, có giải thích, có thống kê mức', (await txt('.result .score')).trim() === '3/3' && (await txt('.full')).includes('gt2') && (await page.locator('.ex-st').count()) === 3);
    check('không có thông báo "chưa lưu được kết quả" (người lạ không cần lưu)', !(await txt('.full')).includes('Chưa lưu được'));
    const d = await db();
    check('người lạ: không ghi gì vào máy chủ, chỉ gọi get_shared_exam', d.exam_attempts.length === 0 && d.calls.every(c => c[0] === 'rpc' && c[1] === 'get_shared_exam'), JSON.stringify(d.calls));
    check('không lưu bài làm dở vào máy', (await page.evaluate(() => localStorage.getItem('jp_exam_run'))) === null);
    await page.click('[data-ea=again]'); await page.waitForSelector('#ex-go'); await page.click('.sheet [data-close]');
    await page.waitForSelector('[data-ea=again]', { state: 'detached' }).catch(() => { });
    check('"Làm lại" mở lại hộp bắt đầu', true);
    check('không có lỗi JS', errors.length === 0, errors.join(' | '));
  }, { name: 'share-guest' });

  // ── chia sẻ: link sai / đã thu hồi ──
  await session({ ...SEED, ...EXAM_SEED, signedIn: false }, async ({ page, check }) => {
    await page.evaluate(() => { location.href = location.pathname + '?thi=000000000000000000000000'; }); await page.waitForSelector('.ex-pub');
    check('link không tồn tại / đã thu hồi: báo rõ + có đường vào ứng dụng', (await page.locator('.ex-pub').innerText()).includes('không còn hiệu lực') && (await page.locator('.ex-pub a').count()) === 1);
  }, { name: 'share-bad' });

  // ── chia sẻ: người nhận ĐÃ đăng nhập ──
  await session({ ...SEED, ...EXAM_SEED }, async ({ page, check, db }) => {
    const txt = async sel => (await page.locator(sel).innerText());
    await page.waitForSelector('#view');
    await page.evaluate(t => { location.href = location.pathname + '?thi=' + t; }, TOK); await page.waitForSelector('#pb-go');
    check('đã đăng nhập: hiện nút lưu bản sao và nói kết quả sẽ vào lịch sử', (await page.locator('#pb-copy').count()) === 1 && (await txt('.ex-pub')).includes('Lịch sử'));
    await page.click('#pb-copy'); await page.waitForTimeout(500);
    let d = await db(); check('lưu bản sao: thêm 1 đề mới (cùng nội dung) vào tài khoản', d.exams.length === 2 && d.exam_questions.filter(q => q.exam_id !== 'e1').length === 3);
    await page.click('#pb-go'); await page.waitForSelector('#ex-go'); await page.click('#ex-go'); await page.waitForSelector('.ex-opt');
    await page.click('[data-ea=submit]'); await page.waitForSelector('#cf-ok'); await page.click('#cf-ok'); await page.waitForSelector('.result .score'); await page.waitForTimeout(300);
    d = await db(); check('kết quả được ghi vào lịch sử của người đã đăng nhập (không gắn đề nào)', d.exam_attempts.length === 1 && d.exam_attempts[0].exam_id === null && d.exam_attempts[0].total === 3 && d.exam_attempts[0].exam_title === 'Đề chia sẻ');
  }, { name: 'share-user' });
};
